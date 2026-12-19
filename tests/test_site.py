"""Run with python3 -m unittest discover -s tests from the repository root."""
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
PAGES = ['index.html', 'products.html', 'about.html', 'contact.html']


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.tags = []
        self.stack = []
        self.feed(path.read_text(encoding='utf-8'))
        self.close()
        if self.stack:
            raise ValueError(f'Unclosed tags: {self.stack}')

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs), tuple(self.stack)))
        if tag not in {'meta', 'link', 'img', 'br', 'source', 'input'}:
            self.stack.append(tag)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if self.stack.pop() != tag:
            raise ValueError(f'Mismatched tag at {self.getpos()}')

    def find(self, tag, parent=None):
        return [attrs for name, attrs, stack in self.tags
                if tag == name and (not parent or parent in stack)]


class BakerySite(unittest.TestCase):
    def test_pages(self):
        self.assertEqual(set(PAGES), {p.name for p in SITE.glob('*.html')})
        for filename in PAGES:
            with self.subTest(filename=filename):
                page = Page(SITE / filename)
                for tag in ['html', 'title', 'header', 'nav', 'main', 'h1', 'footer']:
                    self.assertEqual(len(page.find(tag)), 1, tag)
                self.assertEqual(page.find('html')[0]['lang'], 'en')
                self.assertTrue(page.find('h1', 'main'))
                self.assertTrue(page.find('ul', 'nav'))
                nav = page.find('a', 'nav')
                self.assertEqual([a['href'] for a in nav], PAGES)
                self.assertEqual([a['href'] for a in nav if 'aria-current' in a], [filename])
                self.assertEqual([a['href'] for a in page.find('link', 'head')
                                  if a.get('rel') == 'stylesheet'], ['styles.css'])
                self.assertTrue(any(m.get('name') == 'viewport' for m in page.find('meta')))
                for tag, attrs, _ in page.tags:
                    self.assertNotEqual(tag, 'style')
                    self.assertFalse(any(k == 'style' or k.startswith('on') for k in attrs))
                    for key in ['src', 'srcset', 'href']:
                        if key in attrs:
                            link, _, anchor = attrs[key].partition('#')
                            asset = (SITE / (link or filename)).resolve()
                            self.assertTrue(asset.is_relative_to(SITE) and asset.is_file(), asset)
                            if anchor:
                                target = Page(asset)
                                self.assertIn(anchor, {a.get('id') for _, a, _ in target.tags})
                    if tag == 'img':
                        if attrs.get('class') in ('seal', 'stamp'):
                            self.assertEqual(attrs['alt'], '')
                        else:
                            self.assertTrue(attrs['alt'].strip())

    def test_scripts(self):
        for name in PAGES:
            scripts = Page(SITE / name).find('script')
            if name in ('products.html', 'contact.html'):
                self.assertEqual(scripts, [{'src': 'pickup.js', 'defer': None}])
            else:
                self.assertEqual(scripts, [])

    def test_stylesheet(self):
        css = (SITE / 'styles.css').read_text(encoding='utf-8')
        self.assertIn('display: flex', css)
        self.assertIn('@media (min-width:', css)
        for path in re.findall(r'url\("([^"]+)"\)', css):
            self.assertTrue((SITE / path).is_file(), path)

    def test_media(self):
        home = Page(SITE / 'index.html')
        self.assertTrue(home.find('source', 'picture')[0]['media'])
        self.assertTrue(home.find('img', 'picture'))
        menu = Page(SITE / 'products.html')
        self.assertTrue(menu.find('figcaption', 'figure'))
        self.assertIn('signature-loaf', menu.find('img', 'figure')[0]['src'])
        story = Page(SITE / 'about.html')
        self.assertEqual(story.find('source', 'audio')[0]['type'], 'audio/mpeg')
        self.assertTrue(story.find('summary', 'details'))

    def test_form(self):
        contact = Page(SITE / 'contact.html')
        opener = next(b for b in contact.find('button') if b.get('command') == 'show-modal')
        self.assertEqual(opener['commandfor'], contact.find('dialog')[0]['id'])
        self.assertEqual(contact.find('form', 'dialog')[0]['method'], 'dialog')
        self.assertEqual(len(contact.find('legend', 'fieldset')), 2)
        fields = {attr['id']: attr for tag in ('input', 'textarea', 'select')
                  for attr in contact.find(tag, 'form')}
        self.assertEqual(set(fields), {'name', 'email', 'day', 'items', 'kind', 'notes'})
        self.assertCountEqual(fields, [a['for'] for a in contact.find('label')])
        self.assertEqual(fields['email']['type'], 'email')
        self.assertEqual(fields['day']['type'], 'date')
        self.assertSetEqual({k for k, a in fields.items() if 'required' in a},
                            {'name', 'email', 'kind', 'items'})


if __name__ == '__main__':
    unittest.main()
