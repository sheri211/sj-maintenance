from html.parser import HTMLParser
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class NavigationParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_sidebar = False
        self.in_bottom = False
        self.details_depth = 0
        self.sidebar_primary = []
        self.sidebar_secondary = []
        self.bottom_tabs = []
        self.page_ids = set()
        self.summaries = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = set((attrs.get("class") or "").split())
        if tag == "aside" and attrs.get("id") == "side":
            self.in_sidebar = True
        if tag == "nav" and "bottom" in classes:
            self.in_bottom = True
        if tag == "details" and self.in_sidebar:
            self.details_depth += 1
        if tag == "summary" and self.in_sidebar:
            self.summaries += 1
        if tag == "section" and "page" in classes and attrs.get("id"):
            self.page_ids.add(attrs["id"])
        tab = attrs.get("data-tab")
        if tag == "button" and tab:
            if self.in_bottom:
                self.bottom_tabs.append(tab)
            elif self.in_sidebar:
                (self.sidebar_secondary if self.details_depth else self.sidebar_primary).append(tab)

    def handle_endtag(self, tag):
        if tag == "details" and self.in_sidebar and self.details_depth:
            self.details_depth -= 1
        elif tag == "nav" and self.in_bottom:
            self.in_bottom = False
        elif tag == "aside" and self.in_sidebar:
            self.in_sidebar = False


class NavigationInformationArchitectureTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (ROOT / "app" / "index.html").read_text(encoding="utf-8")
        cls.parser = NavigationParser()
        cls.parser.feed(cls.html)
        cls.ui = (ROOT / "app" / "sj-ui.js").read_text(encoding="utf-8")

    def test_sidebar_has_five_primary_destinations_in_priority_order(self):
        self.assertEqual(self.parser.sidebar_primary, ["dashboard", "garage", "service", "obd", "ai"])

    def test_secondary_pages_are_retained_in_four_collapsible_groups(self):
        self.assertEqual(self.parser.summaries, 4)
        self.assertEqual(set(self.parser.sidebar_secondary), {
            "fuel", "reminders", "inspection", "workshop", "dtc", "vin",
            "catalog", "epa", "technical", "oem", "cloud", "backup"
        })
        self.assertEqual(len(self.parser.sidebar_secondary), 12)

    def test_every_navigation_destination_has_a_real_page_and_is_unique(self):
        destinations = self.parser.sidebar_primary + self.parser.sidebar_secondary
        self.assertEqual(len(destinations), 17)
        self.assertEqual(len(destinations), len(set(destinations)))
        self.assertEqual(set(destinations), self.parser.page_ids)

    def test_mobile_navigation_has_five_primary_destinations(self):
        self.assertEqual(self.parser.bottom_tabs, ["dashboard", "garage", "ai", "service", "obd"])

    def test_drawer_has_an_accessible_menu_button_and_no_dead_more_button(self):
        self.assertIn('id="menuBtn"', self.html)
        self.assertIn('aria-controls="side"', self.html)
        self.assertIn('aria-expanded="false"', self.html)
        self.assertNotIn('id="moreBtn"', self.html)
        self.assertIn('aria-expanded', self.ui)
        self.assertNotIn('moreBtn', self.ui)


if __name__ == "__main__":
    unittest.main()
