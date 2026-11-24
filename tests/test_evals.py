"""Tests for evaluation suites E1 through E6 (V-E1, V-E2, V-E3)."""

import json

from connectsafe.evals.run_all import run_all_evaluations
from connectsafe.evals.suites import (
    evaluate_extraction_e5,
    evaluate_numbers_e6,
    evaluate_rag_e3,
    evaluate_tool_sequence_e4,
)


def test_eval_template_files_report_skipped(tmp_path):
    """Verify template eval files report SKIPPED and never fabricate (V-E3)."""
    # 1. RAG E3 template
    res_e3 = evaluate_rag_e3(questions_file="eval/rag_questions.json")
    assert res_e3["skipped"] is True
    assert any("SKIPPED" in note for note in res_e3["notes"])
    assert res_e3["n"] >= 1

    # 2. Tool sequences E4 template
    res_e4 = evaluate_tool_sequence_e4(sequence_file="eval/tool_sequences.json")
    assert res_e4["skipped"] is True
    assert any("SKIPPED" in note for note in res_e4["notes"])
    assert res_e4["n"] >= 1

    # 3. Extraction E5 template
    res_e5 = evaluate_extraction_e5(extraction_file="eval/extraction_messages.json")
    assert res_e5["skipped"] is True
    assert any("SKIPPED" in note for note in res_e5["notes"])
    assert res_e5["n"] >= 1


def test_eval_runner_completeness_and_sample_counts(tmp_path):
    """Verify all suites are reported and every report includes sample counts n (V-E2)."""
    out_json = tmp_path / "results.json"
    out_md = tmp_path / "eval_report.md"

    results = run_all_evaluations(output_json=out_json, output_md=out_md, seed=42)

    assert out_json.exists()
    assert out_md.exists()

    # Verify all suites present
    for suite_id in ["E1", "E2", "E3", "E4", "E5", "E6"]:
        assert suite_id in results
        suite_res = results[suite_id]
        # V-E2: Every report has sample count n
        assert "n" in suite_res
        assert isinstance(suite_res["n"], int)
        assert suite_res["n"] >= 0
        assert "metrics" in suite_res
        assert "intervals" in suite_res
        assert "notes" in suite_res
        assert "skipped" in suite_res


def test_eval_runner_idempotency(tmp_path):
    """Verify evaluation runner execution is strictly idempotent (V-E1)."""
    out1_json = tmp_path / "results1.json"
    out2_json = tmp_path / "results2.json"

    res1 = run_all_evaluations(output_json=out1_json, output_md=tmp_path / "rep1.md", seed=42)
    res2 = run_all_evaluations(output_json=out2_json, output_md=tmp_path / "rep2.md", seed=42)

    # Convert to JSON strings to compare exact equality
    assert json.dumps(res1, sort_keys=True) == json.dumps(res2, sort_keys=True)


def test_e6_number_grounding_eval():
    """Verify E6 evaluates grounded vs ungrounded answers correctly."""
    valid_sample = [
        {
            "reply": "Your required connection buffer at ORD is 75 minutes.",
            "tool_results": [{"required_layover_min": 75}],
            "user_message": "How much buffer do I need?",
        }
    ]
    res_valid = evaluate_numbers_e6(valid_sample)
    assert res_valid["n"] == 1
    assert res_valid["metrics"]["grounding_rate"] == 1.0

    hallucinated_sample = [
        {
            "reply": "Your buffer is 999 minutes.",
            "tool_results": [{"required_layover_min": 75}],
            "user_message": "How much buffer do I need?",
        }
    ]
    res_hallucinated = evaluate_numbers_e6(hallucinated_sample)
    assert res_hallucinated["n"] == 1
    assert res_hallucinated["metrics"]["grounding_rate"] == 0.0
