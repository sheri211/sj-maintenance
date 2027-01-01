from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class AIEvidenceIntegrationTests(unittest.TestCase):
    def test_exact_fitment_retrieval_is_part_of_offline_assistant_answer(self):
        source = (ROOT / "app" / "sj-ai.js").read_text(encoding="utf-8")
        self.assertIn("window.SJTechnicalRetrieval.search(question,fitmentVehicle,3)", source)
        self.assertIn("technicalEvidence", source)
        self.assertIn("renderTechnicalEvidence(a.technicalEvidence)", source)

    def test_provenance_fields_and_safe_source_links_are_rendered(self):
        source = (ROOT / "app" / "sj-ai.js").read_text(encoding="utf-8")
        for field in ("source_url", "content_sha256", "reviewer", "market_scope", "vehicle_fitment", "verification_state"):
            self.assertIn(field, source)
        self.assertIn('target="_blank" rel="noopener noreferrer"', source)
        self.assertIn('p.source_url.startsWith("https://")', source)

    def test_online_context_does_not_receive_technical_profile_or_catalogue(self):
        source = (ROOT / "app" / "sj-ai.js").read_text(encoding="utf-8")
        start = source.index("function vehicleContext(vehicleId)")
        end = source.index("\n}\nconst history", start)
        context = source[start:end]
        for field in ("market:", "platformCode:", "transmissionCode:", "technicalEvidence"):
            self.assertNotIn(field, context)


if __name__ == "__main__":
    unittest.main()
