from html.parser import HTMLParser
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "app" / "index.html"
UI = ROOT / "app" / "sj-ui.js"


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
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = set((attrs.get("class") or "").split())

        if tag == "aside" and attrs.get("id") == "side":
            self.in_sidebar = True
        if tag == "nav" and "bottom" in classes:
            self.in_bottom = True
        if tag == "details" and self.in_sidebar:
            self.details_depth += 1
        if tag == "section" and "page" in classes and attrs.get("id"):
            self.page_ids.add(attrs["id"])
        if attrs.get("id"):
            self.ids.add(attrs["id"])

        tab = attrs.get("data-tab")
        if tag == "button" and tab:
            if self.in_bottom:
                self.bottom_tabs.append(tab)
            elif self.in_sidebar:
                if self.details_depth:
                    self.sidebar_secondary.append(tab)
                else:
                    self.sidebar_primary.append(tab)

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
        cls.html = HTML.read_text(encoding="utf-8")
        cls.parser = NavigationParser()
        cls.parser.feed(cls.html)
        cls.ui = UI.read_text(encoding="utf-8")

    def test_sidebar_exposes_only_five_primary_destinations(self):
        self.assertEqual(
            self.parser.sidebar_primary,
            ["dashboard", "garage", "service", "obd", "ai"],
        )

    def test_all_secondary_pages_remain_reachable_in_collapsible_groups(self):
        self.assertEqual(
            set(self.parser.sidebar_secondary),
            {
                "fuel", "reminders", "inspection", "workshop", "dtc", "vin",
                "catalog", "epa", "technical", "apis", "oem", "cloud", "backup", "costs", "workshop-team",
            },
        )
        self.assertEqual(len(self.parser.sidebar_secondary), 15)
        self.assertTrue(all(tab in self.html for tab in self.parser.sidebar_secondary))
        self.assertEqual(
            len(self.parser.sidebar_primary + self.parser.sidebar_secondary),
            len(set(self.parser.sidebar_primary + self.parser.sidebar_secondary)),
        )

    def test_every_sidebar_destination_has_a_real_page(self):
        destinations = self.parser.sidebar_primary + self.parser.sidebar_secondary
        self.assertEqual(set(destinations), self.parser.page_ids)

    def test_mobile_navigation_uses_five_primary_destinations(self):
        self.assertEqual(
            self.parser.bottom_tabs,
            ["dashboard", "garage", "ai", "service", "obd"],
        )

    def test_drawer_remains_available_from_the_top_bar_menu(self):
        self.assertIn('id="menuBtn"', self.html)
        self.assertNotIn('id="moreBtn"', self.html)
        self.assertIn('$("menuBtn").onclick=()=>drawer(true);', self.ui)
        self.assertNotIn('$("moreBtn")', self.ui)


if __name__ == "__main__":
    unittest.main()
