import os
import sys
import json
import re
import time
from flask import Flask, send_from_directory, jsonify, request

if getattr(sys, 'frozen', False):
    BASE_DIR = sys._MEIPASS
    PERSIST_DIR = os.path.dirname(sys.executable)
else:
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    PERSIST_DIR = BASE_DIR

ASSETS_DIR = os.path.join(BASE_DIR, 'assets', 'Pixel Crawler - Free Pack')
AUDIO_DIR = os.path.join(BASE_DIR, 'assets', 'audio')
DATA_DIR = os.path.join(BASE_DIR, 'data')
SAVES_DIR = os.path.join(PERSIST_DIR, 'data', 'saves')
MODS_DIR = os.path.join(DATA_DIR, 'mods')

os.makedirs(SAVES_DIR, exist_ok=True)
os.makedirs(MODS_DIR, exist_ok=True)
os.makedirs(AUDIO_DIR, exist_ok=True)

app = Flask(__name__)


@app.after_request
def add_no_cache_headers(resp):
    path = request.path or ''
    if path == '/' or path.endswith(('.html', '.js', '.css', '.json')):
        resp.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
    return resp

SLOT_RE = re.compile(r'^[a-zA-Z0-9_-]{1,32}$')


def _safe_slot_path(slot):
    if not slot or not SLOT_RE.match(slot):
        return None
    return os.path.join(SAVES_DIR, f'{slot}.json')


@app.route('/')
def index():
    return send_from_directory(BASE_DIR, 'index.html')


@app.route('/manifest.json')
def serve_manifest():
    return send_from_directory(BASE_DIR, 'manifest.json')


@app.route('/css/<path:path>')
def serve_css(path):
    return send_from_directory(os.path.join(BASE_DIR, 'css'), path)


@app.route('/js/<path:path>')
def serve_js(path):
    return send_from_directory(os.path.join(BASE_DIR, 'js'), path)


@app.route('/data/<path:path>')
def serve_data(path):
    # Prevent serving arbitrary files outside data dir; Flask send_from_directory protects traversal
    return send_from_directory(DATA_DIR, path)


@app.route('/assets/<path:path>')
def serve_assets(path):
    return send_from_directory(ASSETS_DIR, path)


@app.route('/audio/<path:path>')
def serve_audio(path):
    return send_from_directory(AUDIO_DIR, path)


@app.route('/api/audio/list')
def api_audio_list():
    """Auto-discovers custom BGM tracks placed in assets/audio/."""
    exts = ('.ogg', '.mp3', '.wav', '.m4a', '.webm')
    tracks = {}
    all_files = []
    if os.path.isdir(AUDIO_DIR):
        for fname in sorted(os.listdir(AUDIO_DIR)):
            low = fname.lower()
            if not low.endswith(exts):
                continue
            stem = os.path.splitext(low)[0]
            url = f'/audio/{fname}'
            all_files.append({'file': fname, 'name': stem, 'url': url})
            tracks[stem] = url
    return jsonify({'tracks': tracks, 'files': all_files, 'audioDir': 'assets/audio/'})


@app.route('/api/health')
def api_health():
    return jsonify({
        'status': 'ok',
        'assets_exists': os.path.isdir(ASSETS_DIR),
        'saves_dir': SAVES_DIR,
    })


@app.route('/api/assets/list')
def api_assets_list():
    """Lists all PNG files inside the configured assets directory."""
    files = []
    if os.path.isdir(ASSETS_DIR):
        for root, _, filenames in os.walk(ASSETS_DIR):
            for fname in filenames:
                if fname.lower().endswith('.png'):
                    full = os.path.join(root, fname)
                    rel = os.path.relpath(full, ASSETS_DIR).replace('\\', '/')
                    files.append(rel)
    files.sort()
    return jsonify({'base': '/assets', 'count': len(files), 'files': files})


@app.route('/api/assets/config')
def api_assets_config():
    cfg_path = os.path.join(DATA_DIR, 'assets.json')
    if not os.path.exists(cfg_path):
        return jsonify({'error': 'assets.json not found'}), 404
    with open(cfg_path, 'r', encoding='utf-8') as f:
        return jsonify(json.load(f))


@app.route('/api/saves', methods=['GET'])
def api_list_saves():
    saves = []
    for fname in sorted(os.listdir(SAVES_DIR)):
        if not fname.endswith('.json'):
            continue
        slot = fname[:-5]
        fpath = os.path.join(SAVES_DIR, fname)
        try:
            with open(fpath, 'r', encoding='utf-8') as f:
                data = json.load(f)
            saves.append({
                'slot': slot,
                'name': data.get('name', slot),
                'seed': data.get('seed', 0),
                'playerClass': data.get('player', {}).get('classId', 'knight'),
                'day': data.get('time', {}).get('day', 1),
                'modifiedTiles': len(data.get('world', {}).get('deltas', data.get('worldDeltas', {}))),
                'updatedAt': data.get('updatedAt', os.path.getmtime(fpath)),
            })
        except Exception:
            continue
    return jsonify({'saves': saves})


@app.route('/api/save', methods=['POST'])
def api_save_game():
    payload = request.get_json(silent=True)
    if not payload or not isinstance(payload, dict):
        return jsonify({'error': 'Invalid JSON payload'}), 400
    slot = str(payload.get('slot', 'slot1'))
    fpath = _safe_slot_path(slot)
    if not fpath:
        return jsonify({'error': 'Invalid save slot name'}), 400

    payload['slot'] = slot
    payload['updatedAt'] = int(time.time())
    os.makedirs(SAVES_DIR, exist_ok=True)
    tmp_path = f'{fpath}.{os.getpid()}.{time.time_ns()}.tmp'
    with open(tmp_path, 'w', encoding='utf-8') as f:
        json.dump(payload, f)
    os.replace(tmp_path, fpath)
    return jsonify({'status': 'saved', 'slot': slot, 'updatedAt': payload['updatedAt']})


@app.route('/api/load/<slot>', methods=['GET'])
def api_load_game(slot):
    fpath = _safe_slot_path(slot)
    if not fpath or not os.path.exists(fpath):
        return jsonify({'error': 'Save not found'}), 404
    with open(fpath, 'r', encoding='utf-8') as f:
        data = json.load(f)
    return jsonify(data)


@app.route('/api/delete/<slot>', methods=['DELETE'])
def api_delete_game(slot):
    fpath = _safe_slot_path(slot)
    if not fpath or not os.path.exists(fpath):
        return jsonify({'error': 'Save not found'}), 404
    os.remove(fpath)
    return jsonify({'status': 'deleted', 'slot': slot})


@app.route('/api/mods', methods=['GET'])
def api_list_mods():
    """Lists custom JSON resource/overhaul packs placed in data/mods/."""
    mods = []
    if os.path.isdir(MODS_DIR):
        for fname in sorted(os.listdir(MODS_DIR)):
            if not fname.endswith('.json'):
                continue
            try:
                with open(os.path.join(MODS_DIR, fname), 'r', encoding='utf-8') as f:
                    data = json.load(f)
                mods.append({
                    'file': fname,
                    'id': data.get('id', fname[:-5]),
                    'name': data.get('name', fname[:-5]),
                    'author': data.get('author', 'Community'),
                    'description': data.get('description', ''),
                    'itemOverrides': data.get('itemOverrides', {}),
                    'biomeOverrides': data.get('biomeOverrides', {}),
                })
            except Exception:
                continue
    return jsonify({'mods': mods})


@app.route('/api/worlds', methods=['GET'])
def api_list_shared_worlds():
    """Lists persistent shared cloud-style worlds accessible to any LAN/server friend."""
    worlds = []
    for fname in sorted(os.listdir(SAVES_DIR)):
        if not fname.startswith('shared_') or not fname.endswith('.json'):
            continue
        wid = fname[len('shared_'):-5]
        try:
            with open(os.path.join(SAVES_DIR, fname), 'r', encoding='utf-8') as f:
                d = json.load(f)
            worlds.append({
                'id': wid,
                'name': d.get('name', wid),
                'seed': d.get('seed', 0),
                'day': d.get('time', {}).get('day', 1),
                'rules': d.get('rules', {}),
                'updatedAt': d.get('updatedAt', 0),
            })
        except Exception:
            continue
    return jsonify({'worlds': worlds})


@app.route('/api/worlds/<wid>', methods=['GET', 'POST'])
def api_shared_world(wid):
    if not SLOT_RE.match(wid):
        return jsonify({'error': 'Invalid world ID'}), 400
    fpath = os.path.join(SAVES_DIR, f'shared_{wid}.json')
    if request.method == 'GET':
        if not os.path.exists(fpath):
            return jsonify({'error': 'Shared world not found'}), 404
        with open(fpath, 'r', encoding='utf-8') as f:
            return jsonify(json.load(f))
    payload = request.get_json(silent=True) or {}
    payload['id'] = wid
    payload['updatedAt'] = int(time.time())
    tmp = fpath + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(payload, f)
    os.replace(tmp, fpath)
    return jsonify({'status': 'synced', 'id': wid, 'updatedAt': payload['updatedAt']})


if __name__ == '__main__':
    port = int(os.environ.get('PORT', '5050'))
    print(f'PixelCraft Realms server running at http://localhost:{port}')
    print(f'Configured assets directory: {ASSETS_DIR}')
    debug_mode = os.environ.get('FLASK_DEBUG', '0') == '1'
    app.run(host='0.0.0.0', port=port, debug=debug_mode, use_reloader=False)
