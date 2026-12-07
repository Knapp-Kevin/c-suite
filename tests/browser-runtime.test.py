"""Qualification dependency failures must not hide unexpected browser crashes."""
import importlib.util
from pathlib import Path
import sys
import unittest

spec = importlib.util.spec_from_file_location('qualify_browser', Path(__file__).resolve().parents[1] / 'tools' / 'qualify-browser.py')
browser = importlib.util.module_from_spec(spec)
spec.loader.exec_module(browser)


class BrowserDependencyTests(unittest.TestCase):
    def test_missing_playwright_binary(self):
        self.assertTrue(browser.missing_browser_dependency(Exception("Executable doesn't exist at /missing/chrome")))

    def test_missing_absolute_launcher_target(self):
        self.assertTrue(browser.missing_browser_dependency(Exception('exec: /nonexistent-csuite-browser/runtime: not found')))

    def test_existing_target_not_hidden(self):
        self.assertFalse(browser.missing_browser_dependency(Exception(f'exec: {sys.executable}: not found')))

    def test_unexpected_crash_not_hidden(self):
        self.assertFalse(browser.missing_browser_dependency(Exception('Target page, context or browser has been closed')))

    def test_relative_error_not_hidden(self):
        self.assertFalse(browser.missing_browser_dependency(Exception('exec: relative/browser: not found')))


if __name__ == '__main__':
    unittest.main()
