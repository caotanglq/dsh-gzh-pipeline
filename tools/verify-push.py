import json, urllib.request

req = urllib.request.Request(
    'https://api.github.com/repos/caotanglq/dsh-gzh-pipeline/git/trees/main?recursive=1',
    headers={'User-Agent': 'dsh', 'Accept': 'application/vnd.github+json'},
)
data = json.load(urllib.request.urlopen(req, timeout=30))
for item in data.get('tree', []):
    if item['type'] == 'blob':
        print('%-34s %6d B' % (item['path'], item.get('size', 0)))

r2 = urllib.request.Request(
    'https://api.github.com/repos/caotanglq/dsh-gzh-pipeline',
    headers={'User-Agent': 'dsh', 'Accept': 'application/vnd.github+json'},
)
repo = json.load(urllib.request.urlopen(r2, timeout=30))
print('\nrepo:', repo['full_name'], '| visibility:', repo['visibility'], '| default:', repo['default_branch'])
print('url :', repo['html_url'])
