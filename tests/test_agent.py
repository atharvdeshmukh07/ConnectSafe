"""Tests for agent itinerary schemas, memory, step bounds, and grounding (V-AG1 to V-AG9)."""

import pytest
from fastapi.testclient import TestClient

from connectsafe.agent.loop import FakeLLMClient, run_agent_turn
from connectsafe.agent.memory import get_user_preferences, save_user_preference
from connectsafe.agent.numbers import build_template_fallback_answer, verify_number_grounding
from connectsafe.agent.schemas import Itinerary
from connectsafe.api.main import app


def test_itinerary_validation_rejection():
    """Verify invalid itineraries are rejected with clear validation errors (V-AG1)."""
    # Valid itinerary
    valid = Itinerary(airport="ORD", arrival_time_local="14:30", weekday=2)
    assert valid.airport == "ORD"
    assert valid.arrival_time_local == "14:30"

    # Unsupported airport raises error
    with pytest.raises(ValueError):
        Itinerary(airport="INVALID_AIRPORT", arrival_time_local="14:30")

    # Invalid time format raises error
    with pytest.raises(ValueError):
        Itinerary(airport="ORD", arrival_time_local="25:99")


def test_preference_persistence_in_memory():
    """Verify preferences persist across requests for the same user (V-AG3)."""
    user_id = "test-user-uuid-1234"
    save_user_preference(user_id, key="avoid_airline", value=["NK", "F9"])
    save_user_preference(user_id, key="max_wait_minutes", value=180)

    prefs = get_user_preferences(user_id)
    assert prefs["avoid_airline"] == ["NK", "F9"]
    assert prefs["max_wait_minutes"] == 180


def test_unknown_preference_key_rejected():
    """Verify unknown preference keys are rejected (V-AG4)."""
    with pytest.raises(ValueError):
        save_user_preference("user-1", key="unknown_random_key", value=123)


def test_agent_loop_runs_without_network():
    """Verify agent loop runs with FakeLLMClient without network calls (V-AG7)."""
    fake_client = FakeLLMClient(
        canned_steps=[
            {
                "reply": "Based on BTS data, your requested flight connection was analyzed.",
                "tool_calls": [],
            }
        ]
    )
    resp = run_agent_turn(
        "What is the buffer for ORD at 14:00?", user_id="user-1", client=fake_client
    )
    assert resp.user_id == "user-1"
    assert "BTS" in resp.reply
    assert len(resp.tool_calls) > 0
    assert "statistical estimate" in resp.disclaimer.lower()


def test_number_grounding_catches_unsupported_numbers():
    """Verify mechanical number grounding detects hallucinated numbers (V-AG8, V-AG9)."""
    user_msg = "How long do I need between flights at ORD?"
    tool_results = [{"required_layover_min": 85, "target": 0.95, "transfer_minutes": 60}]

    # Grounded reply (85, 95%, 60)
    grounded_reply = "You need 85 minutes for a 95% chance of making the connection."
    is_grounded, unsupported = verify_number_grounding(grounded_reply, user_msg, tool_results)
    assert is_grounded is True
    assert len(unsupported) == 0

    # Hallucinated reply (invented 99.9% and 42 minutes)
    hallucinated_reply = "You only need 42 minutes for 99.9% connection success!"
    is_grounded, unsupported = verify_number_grounding(hallucinated_reply, user_msg, tool_results)
    assert is_grounded is False
    assert 42.0 in unsupported or 99.9 in unsupported

    # V-AG9: Fallback template answer
    fallback = build_template_fallback_answer(tool_results)
    assert "85" in fallback
    assert "95%" in fallback


def test_chat_and_feedback_api_endpoints():
    """Verify POST /chat and POST /feedback routes."""
    client = TestClient(app)

    # Chat request
    chat_payload = {"message": "What is the policy for baggage re-check on separate tickets?"}
    chat_res = client.post("/chat", json=chat_payload)
    assert chat_res.status_code == 200
    chat_data = chat_res.json()
    assert "chat_id" in chat_data
    assert "reply" in chat_data
    assert "disclaimer" in chat_data

    # Feedback request
    fb_payload = {"chat_id": chat_data["chat_id"], "thumbs": 1}
    fb_res = client.post("/feedback", json=fb_payload)
    assert fb_res.status_code == 200
    assert fb_res.json()["ok"] is True


def test_offline_agent_greeting_and_clarification():
    """Verify greetings return helpful guidance rather than a canned analysis string."""
    for greeting in ["hi", "hello", "help"]:
        resp = run_agent_turn(greeting, user_id="greet-user", client=FakeLLMClient())
        assert resp.tool_calls == []
        assert "ConnectSafe" in resp.reply
        assert "was analyzed" not in resp.reply

    unknown = run_agent_turn("tell me a joke about cats", user_id="u2", client=FakeLLMClient())
    assert unknown.clarification_needed is True
    assert unknown.tool_calls == []
    assert "ConnectSafe" in unknown.reply


def test_offline_agent_parses_buffer_rank_policy_and_preferences():
    """Verify offline heuristic routes to the right tool with parsed parameters."""
    buf_resp = run_agent_turn(
        "What is the safe layover for LAX at 16:00 on Friday with checked bags at 90%?",
        user_id="parse-user",
        client=FakeLLMClient(),
    )
    assert buf_resp.tool_calls[0]["name"] == "get_buffer"
    args = buf_resp.tool_calls[0]["args"]
    assert args["airport"] == "LAX"
    assert args["arrival_hour"] == 16
    assert args["weekday"] == 4
    assert args["transfer_minutes"] == 60
    assert args["target"] == pytest.approx(0.90)
    assert "LAX" in buf_resp.reply
    assert "minutes" in buf_resp.reply

    rank_resp = run_agent_turn(
        "Recommend onward flights departing ORD after 16:00.",
        user_id="parse-user",
        client=FakeLLMClient(),
    )
    assert rank_resp.tool_calls[0]["name"] == "rank_flights"
    assert rank_resp.tool_calls[0]["args"]["airport"] == "ORD"
    assert rank_resp.tool_calls[0]["args"]["arrival_minutes"] == 960
    assert "recommended onward flight" in rank_resp.reply.lower()

    pol_resp = run_agent_turn(
        "What are my baggage rights on separate flight tickets?",
        user_id="parse-user",
        client=FakeLLMClient(),
    )
    assert pol_resp.tool_calls[0]["name"] == "search_policy"
    assert "separate" in pol_resp.reply.lower() or "bag" in pol_resp.reply.lower()

    pref_resp = run_agent_turn(
        "Avoid Spirit and Frontier",
        user_id="pref-user-chat",
        client=FakeLLMClient(),
    )
    assert pref_resp.tool_calls[0]["name"] == "save_preference"
    assert pref_resp.tool_calls[0]["args"]["value"] == ["NK", "F9"]
    assert "avoid_airline" in pref_resp.reply
