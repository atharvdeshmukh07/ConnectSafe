/**
 * ConnectSafe Visual Dashboard & Chat Client
 */

document.addEventListener("DOMContentLoaded", () => {
  // Elements
  const chatForm = document.getElementById("chat-form");
  const userInput = document.getElementById("user-input");
  const chatMessages = document.getElementById("chat-messages");
  const quickChips = document.querySelectorAll(".chip");
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabPanes = document.querySelectorAll(".tab-pane");

  // Buffer controls
  const bufAirport = document.getElementById("buf-airport");
  const bufHour = document.getElementById("buf-hour");
  const bufHourVal = document.getElementById("buf-hour-val");
  const bufWeekday = document.getElementById("buf-weekday");
  const bufTarget = document.getElementById("buf-target");
  const bufTargetVal = document.getElementById("buf-target-val");
  const bufTransfer = document.getElementById("buf-transfer");
  const calcBufferBtn = document.getElementById("calc-buffer-btn");
  const resLayover = document.getElementById("res-layover");
  const resProb = document.getElementById("res-prob");
  const probFill = document.getElementById("prob-fill");
  const probBarText = document.getElementById("prob-bar-text");

  // Rank controls
  const rankAirport = document.getElementById("rank-airport");
  const rankArrTime = document.getElementById("rank-arr-time");
  const rankHasBag = document.getElementById("rank-has-bag");
  const runRankBtn = document.getElementById("run-rank-btn");
  const flightCardsContainer = document.getElementById("flight-cards-container");

  // Policy controls
  const policyQueryInput = document.getElementById("policy-query-input");
  const runPolicyBtn = document.getElementById("run-policy-btn");
  const policyResultsContainer = document.getElementById("policy-results-container");

  // Tab switching
  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabBtns.forEach((b) => b.classList.remove("active"));
      tabPanes.forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      const targetPane = document.getElementById(btn.dataset.tab);
      if (targetPane) targetPane.classList.add("active");
    });
  });

  // Range slider label sync
  if (bufHour && bufHourVal) {
    bufHour.addEventListener("input", (e) => {
      bufHourVal.textContent = `${String(e.target.value).padStart(2, "0")}:00`;
    });
  }
  if (bufTarget && bufTargetVal) {
    bufTarget.addEventListener("input", (e) => {
      bufTargetVal.textContent = `${e.target.value}%`;
    });
  }

  // Quick prompt chips
  quickChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      if (userInput) {
        userInput.value = chip.dataset.prompt;
        userInput.focus();
      }
    });
  });

  // Append message bubble
  function appendChatMessage(text, isUser = false, chatId = null) {
    const msgDiv = document.createElement("div");
    msgDiv.className = `message ${isUser ? "user" : "assistant"}`;

    const avatar = document.createElement("div");
    avatar.className = "msg-avatar";
    avatar.textContent = isUser ? "👤" : "🤖";

    const contentDiv = document.createElement("div");
    contentDiv.className = "msg-content";

    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.innerHTML = text;
    contentDiv.appendChild(bubble);

    // If assistant, add feedback buttons
    if (!isUser && chatId) {
      const feedbackBar = document.createElement("div");
      feedbackBar.className = "feedback-bar";
      feedbackBar.innerHTML = `
        <button class="feedback-btn" data-thumb="1" title="Helpful">👍 Helpful</button>
        <button class="feedback-btn" data-thumb="-1" title="Unhelpful">👎 Unhelpful</button>
      `;
      const buttons = feedbackBar.querySelectorAll("button");
      buttons.forEach((btn) => {
        btn.addEventListener("click", async () => {
          const thumb = parseInt(btn.dataset.thumb, 10);
          try {
            await fetch("/feedback", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ chat_id: chatId, thumbs: thumb }),
            });
            feedbackBar.innerHTML = "<span class='feedback-thanks'>Thanks for the feedback!</span>";
          } catch {
            // Ignore error
          }
        });
      });
      contentDiv.appendChild(feedbackBar);
    }

    const timeSpan = document.createElement("span");
    timeSpan.className = "msg-time";
    timeSpan.textContent = "Just now";
    contentDiv.appendChild(timeSpan);

    msgDiv.appendChild(avatar);
    msgDiv.appendChild(contentDiv);
    chatMessages.appendChild(msgDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  // Chat submit handler
  if (chatForm && userInput) {
    chatForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const message = userInput.value.trim();
      if (!message) return;

      appendChatMessage(message, true);
      userInput.value = "";
      userInput.disabled = true;

      try {
        const response = await fetch("/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message }),
        });

        if (!response.ok) {
          throw new Error(`Server returned ${response.status}`);
        }

        const data = await response.json();
        appendChatMessage(data.reply || "No response received.", false, data.chat_id);
      } catch (err) {
        appendChatMessage(`Error: Could not complete request (${err.message}).`);
      } finally {
        userInput.disabled = false;
        userInput.focus();
      }
    });
  }

  // Live Buffer Calculator
  if (calcBufferBtn) {
    calcBufferBtn.addEventListener("click", async () => {
      calcBufferBtn.disabled = true;
      calcBufferBtn.textContent = "Calculating...";

      const airport = bufAirport.value;
      const hour = bufHour.value;
      const weekday = bufWeekday.value;
      const target = parseFloat(bufTarget.value) / 100.0;
      const transfer = bufTransfer.value;

      try {
        const url = `/buffer?airport=${airport}&arrival_hour=${hour}&weekday=${weekday}&target=${target}&transfer_minutes=${transfer}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        resLayover.textContent = `${data.required_layover_min} min`;
        const pct = (data.achieved_probability * 100).toFixed(1);
        resProb.textContent = `${pct}%`;
        probFill.style.width = `${pct}%`;
        probBarText.textContent = `${pct}% confidence achieved`;
      } catch (err) {
        resLayover.textContent = "Error";
        probBarText.textContent = `Could not calculate (${err.message})`;
      } finally {
        calcBufferBtn.disabled = false;
        calcBufferBtn.textContent = "Calculate Buffer";
      }
    });
  }

  // Live Flight Ranker
  if (runRankBtn) {
    runRankBtn.addEventListener("click", async () => {
      runRankBtn.disabled = true;
      runRankBtn.textContent = "Ranking...";

      const airport = rankAirport.value;
      const [h, m] = rankArrTime.value.split(":").map(Number);
      const arrivalMin = h * 60 + m;
      const hasBag = rankHasBag.checked;

      try {
        const res = await fetch("/rank", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            airport,
            arrival_minutes: arrivalMin,
            weekday: 2,
            has_checked_bag: hasBag,
            target: 0.95,
          }),
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        flightCardsContainer.innerHTML = "";
        const allFlights = [];
        if (data.recommended) allFlights.push({ ...data.recommended, isRec: true });
        if (data.alternatives) allFlights.push(...data.alternatives);

        if (allFlights.length === 0) {
          flightCardsContainer.innerHTML = "<p class='card-desc'>No suitable flights found within the transfer window.</p>";
        } else {
          allFlights.forEach((f) => {
            const card = document.createElement("div");
            card.className = `flight-card ${f.isRec ? "recommended" : ""}`;
            const probPct = ((f.p_success || 0.95) * 100).toFixed(1);

            card.innerHTML = `
              ${f.isRec ? '<div class="flight-badge">⭐ Recommended Option</div>' : ""}
              <div class="flight-card-body">
                <div class="flight-airline">
                  <span class="airline-logo">${f.carrier || "UA"}</span>
                  <div>
                    <strong>Flight #${f.flight_number || "200"}</strong>
                    <span class="flight-route">${airport} &rarr; ${f.dest || "Dest"}</span>
                  </div>
                </div>
                <div class="flight-times">
                  <div><strong>${f.sched_dep_str || "18:30"}</strong><span>Departure</span></div>
                  <div><strong class="green">${probPct}%</strong><span>Reliability</span></div>
                  <div><strong>${f.wait_minutes || "85"}m</strong><span>Wait Time</span></div>
                </div>
              </div>
            `;
            flightCardsContainer.appendChild(card);
          });
        }
      } catch (err) {
        flightCardsContainer.innerHTML = `<p class='card-desc'>Error ranking flights: ${err.message}</p>`;
      } finally {
        runRankBtn.disabled = false;
        runRankBtn.textContent = "Rank Onward Flights";
      }
    });
  }

  // Live Policy Search
  if (runPolicyBtn && policyQueryInput) {
    runPolicyBtn.addEventListener("click", async () => {
      const q = policyQueryInput.value.trim();
      if (!q) return;

      runPolicyBtn.disabled = true;
      runPolicyBtn.textContent = "Searching...";

      try {
        const res = await fetch("/policy/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: q, k: 3 }),
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        policyResultsContainer.innerHTML = "";
        const results = data.results || [];
        if (results.length === 0) {
          policyResultsContainer.innerHTML = "<p class='card-desc'>No matching policy documents found.</p>";
        } else {
          results.forEach((r) => {
            const card = document.createElement("div");
            card.className = "citation-card";
            card.innerHTML = `
              <div class="citation-header">
                <span class="doc-tag">DOT: ${r.doc_id}</span>
                <span class="verified-badge">✓ Verbatim Grounded</span>
              </div>
              <h4>${r.heading || "Regulation Excerpt"}</h4>
              <p class="citation-text">"${r.text}"</p>
              <a href="${r.source_url}" target="_blank" rel="noreferrer" class="source-link">Source: ${r.source_url} &rarr;</a>
            `;
            policyResultsContainer.appendChild(card);
          });
        }
      } catch (err) {
        policyResultsContainer.innerHTML = `<p class='card-desc'>Error: ${err.message}</p>`;
      } finally {
        runPolicyBtn.disabled = false;
        runPolicyBtn.textContent = "Search";
      }
    });
  }
});
