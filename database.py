import sqlite3
import os
from datetime import datetime

def init_db():
    """Инициализация базы данных"""
    conn = sqlite3.connect('url_shortener.db')
    cursor = conn.cursor()
    
    # Создание таблицы для хранения ссылок
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS links (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        original_url TEXT NOT NULL,
        short_code TEXT UNIQUE NOT NULL,
        title TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        click_count INTEGER DEFAULT 0
    )
    ''')
    
    conn.commit()
    conn.close()

def get_db():
    """Получение соединения с базой данных"""
    conn = sqlite3.connect('url_shortener.db')
    conn.row_factory = sqlite3.Row
    return conn

def generate_short_code():
    """Генерация короткого кода для ссылки"""
    import random
    import string
    characters = string.ascii_letters + string.digits
    return ''.join(random.choice(characters) for _ in range(6))

init_db()