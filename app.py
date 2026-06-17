from flask import Flask, render_template, jsonify, request
import xml.etree.ElementTree as ET
import urllib.request
import re
import os

app = Flask(__name__)

# Cache for feed data to avoid rate limits and speed up local requests
feed_cache = {
    "data": None,
    "last_fetched": None
}

def split_content_html(html, date, link):
    if not html:
        return []
    
    # Regex to find <h3>[Type]</h3> and everything up to the next <h3> or end of string
    pattern = re.compile(r'<h3>(.*?)</h3>(.*?)(?=<h3>|$)', re.DOTALL | re.IGNORECASE)
    matches = pattern.findall(html)
    
    updates = []
    for i, (type_text, body_html) in enumerate(matches):
        type_text = type_text.strip()
        body_html = body_html.strip()
        
        # Strip HTML tags to get clean plain text for tweeting
        body_text = re.sub(r'<[^>]+>', '', body_html)
        # Normalize spaces
        body_text = re.sub(r'\s+', ' ', body_text).strip()
        
        # Build a unique ID for client-side selection
        update_id = f"{date.replace(' ', '_').replace(',', '')}_{i}"
        
        updates.append({
            'id': update_id,
            'type': type_text,
            'html': body_html,
            'text': body_text,
            'link': link
        })
        
    # Fallback if no <h3> tags are present in the entry
    if not updates:
        body_text = re.sub(r'<[^>]+>', '', html)
        body_text = re.sub(r'\s+', ' ', body_text).strip()
        updates.append({
            'id': f"{date.replace(' ', '_').replace(',', '')}_0",
            'type': 'Update',
            'html': html,
            'text': body_text,
            'link': link
        })
        
    return updates

def fetch_feed_data():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    req = urllib.request.Request(
        url, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AntigravityFeedReader/1.0'}
    )
    with urllib.request.urlopen(req, timeout=10) as response:
        xml_data = response.read()
    
    root = ET.fromstring(xml_data)
    namespace = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    for entry_el in root.findall('atom:entry', namespace):
        title = entry_el.find('atom:title', namespace).text
        updated = entry_el.find('atom:updated', namespace).text
        
        link_el = entry_el.find("atom:link[@rel='alternate']", namespace)
        link = link_el.attrib['href'] if link_el is not None else ""
        
        content_el = entry_el.find('atom:content', namespace)
        content_html = content_el.text if content_el is not None else ""
        
        # Split content HTML into granular updates
        updates = split_content_html(content_html, title, link)
        
        entries.append({
            'date': title,
            'updated': updated,
            'link': link,
            'updates': updates
        })
        
    return entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/feed')
def get_feed():
    try:
        force_refresh = request.args.get('refresh', 'false').lower() == 'true'
        
        if force_refresh or feed_cache["data"] is None:
            feed_cache["data"] = fetch_feed_data()
            
        return jsonify({
            "success": True,
            "data": feed_cache["data"]
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
