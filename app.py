from flask import Flask, render_template, request, jsonify, redirect, url_for
from database import get_db, generate_short_code
import validators
from datetime import datetime

app = Flask(__name__)

# 1. ФУНКЦИЯ СОЗДАНИЯ
@app.route('/api/create', methods=['POST'])
def create_short_url():
    """Создание короткой ссылки"""
    data = request.json
    
    if not data or 'url' not in data:
        return jsonify({'error': 'URL is required'}), 400
    
    original_url = data['url']
    title = data.get('title', '')
    
    # Валидация URL
    if not validators.url(original_url):
        return jsonify({'error': 'Invalid URL'}), 400
    
    # Генерация короткого кода
    short_code = generate_short_code()
    
    # Сохранение в базу данных
    conn = get_db()
    cursor = conn.cursor()
    
    try:
        cursor.execute(
            'INSERT INTO links (original_url, short_code, title) VALUES (?, ?, ?)',
            (original_url, short_code, title)
        )
        conn.commit()
        link_id = cursor.lastrowid
    except sqlite3.IntegrityError:
        # Если short_code уже существует, генерируем новый
        short_code = generate_short_code()
        cursor.execute(
            'INSERT INTO links (original_url, short_code, title) VALUES (?, ?, ?)',
            (original_url, short_code, title)
        )
        conn.commit()
        link_id = cursor.lastrowid
    finally:
        conn.close()
    
    short_url = request.host_url + short_code
    
    return jsonify({
        'id': link_id,
        'original_url': original_url,
        'short_url': short_url,
        'short_code': short_code,
        'title': title,
        'created_at': datetime.now().isoformat()
    }), 201

# 2. ФУНКЦИЯ РЕДАКТИРОВАНИЯ
@app.route('/api/edit/<int:link_id>', methods=['PUT'])
def edit_link(link_id):
    """Редактирование заголовка ссылки"""
    data = request.json
    
    if not data or 'title' not in data:
        return jsonify({'error': 'Title is required'}), 400
    
    new_title = data['title']
    
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute(
        'UPDATE links SET title = ? WHERE id = ?',
        (new_title, link_id)
    )
    
    if cursor.rowcount == 0:
        conn.close()
        return jsonify({'error': 'Link not found'}), 404
    
    conn.commit()
    conn.close()
    
    return jsonify({
        'message': 'Link updated successfully',
        'id': link_id,
        'title': new_title
    }), 200

# 3. ФУНКЦИЯ УДАЛЕНИЯ
@app.route('/api/delete/<int:link_id>', methods=['DELETE'])
def delete_link(link_id):
    """Удаление ссылки"""
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('DELETE FROM links WHERE id = ?', (link_id,))
    
    if cursor.rowcount == 0:
        conn.close()
        return jsonify({'error': 'Link not found'}), 404
    
    conn.commit()
    conn.close()
    
    return jsonify({'message': 'Link deleted successfully'}), 200

# 4. ФУНКЦИЯ ПРОСМОТРА (истории)
@app.route('/api/links', methods=['GET'])
def get_all_links():
    """Получение всех ссылок (история)"""
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('''
        SELECT id, original_url, short_code, title, created_at, click_count
        FROM links 
        ORDER BY created_at DESC
    ''')
    
    links = cursor.fetchall()
    conn.close()
    
    links_list = []
    for link in links:
        links_list.append({
            'id': link['id'],
            'original_url': link['original_url'],
            'short_url': request.host_url + link['short_code'],
            'short_code': link['short_code'],
            'title': link['title'] or 'Без названия',
            'created_at': link['created_at'],
            'click_count': link['click_count']
        })
    
    return jsonify(links_list), 200

# Редирект по короткой ссылке
@app.route('/<short_code>')
def redirect_to_original(short_code):
    """Перенаправление по короткой ссылке"""
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute(
        'SELECT original_url FROM links WHERE short_code = ?',
        (short_code,)
    )
    
    link = cursor.fetchone()
    
    if link:
        # Увеличиваем счетчик кликов
        cursor.execute(
            'UPDATE links SET click_count = click_count + 1 WHERE short_code = ?',
            (short_code,)
        )
        conn.commit()
        conn.close()
        return redirect(link['original_url'])
    
    conn.close()
    return jsonify({'error': 'Short URL not found'}), 404

# Главная страница с интерфейсом
@app.route('/')
def index():
    """Главная страница с интерфейсом"""
    return render_template('index.html')

if __name__ == '__main__':
    app.run(debug=True, port=5000)