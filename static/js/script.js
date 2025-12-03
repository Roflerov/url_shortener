// Глобальные переменные
let currentEditId = null;

// DOM элементы
const createBtn = document.getElementById('createBtn');
const originalUrlInput = document.getElementById('originalUrl');
const linkTitleInput = document.getElementById('linkTitle');
const resultContainer = document.getElementById('result');
const linksList = document.getElementById('linksList');
const loading = document.getElementById('loading');
const editModal = document.getElementById('editModal');
const editTitleInput = document.getElementById('editTitle');
const saveEditBtn = document.getElementById('saveEditBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const closeModal = document.querySelector('.close');

// 1. СОЗДАНИЕ ССЫЛКИ
createBtn.addEventListener('click', async () => {
    const originalUrl = originalUrlInput.value.trim();
    const title = linkTitleInput.value.trim();

    if (!originalUrl) {
        alert('Пожалуйста, введите URL');
        return;
    }

    // Добавляем протокол если его нет
    let urlToShorten = originalUrl;
    if (!urlToShorten.startsWith('http://') && !urlToShorten.startsWith('https://')) {
        urlToShorten = 'https://' + urlToShorten;
    }

    createBtn.disabled = true;
    createBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Создание...';

    try {
        const response = await fetch('/api/create', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                url: urlToShorten,
                title: title
            })
        });

        const data = await response.json();

        if (response.ok) {
            // Показываем результат
            resultContainer.innerHTML = `
                <div class="success-message">
                    <h3><i class="fas fa-check-circle" style="color: #2ecc71;"></i> Ссылка создана!</h3>
                    <div class="link-info">
                        <p><strong>Оригинальная ссылка:</strong><br>${data.original_url}</p>
                        <p><strong>Короткая ссылка:</strong></p>
                        <div class="short-link-display">
                            <input type="text" value="${data.short_url}" readonly id="shortUrlInput">
                            <button class="btn btn-success copy-btn" data-url="${data.short_url}">
                                <i class="fas fa-copy"></i> Копировать
                            </button>
                        </div>
                    </div>
                </div>
            `;
            resultContainer.classList.add('show');

            // Копирование по клику
            document.querySelectorAll('.copy-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const url = btn.getAttribute('data-url');
                    navigator.clipboard.writeText(url).then(() => {
                        btn.innerHTML = '<i class="fas fa-check"></i> Скопировано!';
                        setTimeout(() => {
                            btn.innerHTML = '<i class="fas fa-copy"></i> Копировать';
                        }, 2000);
                    });
                });
            });

            // Очищаем поля
            originalUrlInput.value = '';
            linkTitleInput.value = '';

            // Обновляем список ссылок
            loadLinks();
        } else {
            alert(`Ошибка: ${data.error}`);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Произошла ошибка при создании ссылки');
    } finally {
        createBtn.disabled = false;
        createBtn.innerHTML = '<i class="fas fa-magic"></i> Создать короткую ссылку';
    }
});

// 2. ЗАГРУЗКА ИСТОРИИ ССЫЛОК
async function loadLinks() {
    loading.style.display = 'block';
    linksList.innerHTML = '';

    try {
        const response = await fetch('/api/links');
        const links = await response.json();

        if (links.length === 0) {
            linksList.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-link fa-3x" style="color: #bdc3c7;"></i>
                    <h3>Ссылок пока нет</h3>
                    <p>Создайте свою первую короткую ссылку!</p>
                </div>
            `;
        } else {
            links.forEach(link => {
                const linkElement = document.createElement('div');
                linkElement.className = 'link-item';
                linkElement.innerHTML = `
                    <div class="link-header">
                        <div class="link-title">${link.title}</div>
                        <div class="link-actions">
                            <button class="btn btn-secondary edit-btn" data-id="${link.id}">
                                <i class="fas fa-edit"></i> Изменить
                            </button>
                            <button class="btn btn-danger delete-btn" data-id="${link.id}">
                                <i class="fas fa-trash"></i> Удалить
                            </button>
                        </div>
                    </div>
                    <div class="link-urls">
                        <div class="original-url">${link.original_url}</div>
                        <div class="short-url">
                            <a href="${link.short_url}" target="_blank">${link.short_url}</a>
                            <button class="btn btn-success copy-btn-small" data-url="${link.short_url}">
                                <i class="fas fa-copy"></i>
                            </button>
                        </div>
                    </div>
                    <div class="link-meta">
                        <div>Создано: ${new Date(link.created_at).toLocaleString('ru-RU')}</div>
                        <div class="click-count">Кликов: ${link.click_count}</div>
                    </div>
                `;
                linksList.appendChild(linkElement);
            });

            // Добавляем обработчики событий
            document.querySelectorAll('.edit-btn').forEach(btn => {
                btn.addEventListener('click', () => openEditModal(btn.getAttribute('data-id')));
            });

            document.querySelectorAll('.delete-btn').forEach(btn => {
                btn.addEventListener('click', () => deleteLink(btn.getAttribute('data-id')));
            });

            document.querySelectorAll('.copy-btn-small').forEach(btn => {
                btn.addEventListener('click', () => {
                    const url = btn.getAttribute('data-url');
                    navigator.clipboard.writeText(url).then(() => {
                        btn.innerHTML = '<i class="fas fa-check"></i>';
                        setTimeout(() => {
                            btn.innerHTML = '<i class="fas fa-copy"></i>';
                        }, 2000);
                    });
                });
            });
        }
    } catch (error) {
        console.error('Error loading links:', error);
        linksList.innerHTML = `
            <div class="error-state">
                <i class="fas fa-exclamation-triangle fa-3x" style="color: #e74c3c;"></i>
                <h3>Ошибка загрузки</h3>
                <p>Попробуйте обновить страницу</p>
            </div>
        `;
    } finally {
        loading.style.display = 'none';
    }
}

// 3. ОТКРЫТИЕ МОДАЛЬНОГО ОКНА РЕДАКТИРОВАНИЯ
async function openEditModal(linkId) {
    currentEditId = linkId;
    
    // Загружаем текущее название
    try {
        const response = await fetch('/api/links');
        const links = await response.json();
        const link = links.find(l => l.id == linkId);
        
        if (link) {
            editTitleInput.value = link.title;
            editModal.style.display = 'flex';
        }
    } catch (error) {
        console.error('Error loading link:', error);
    }
}

// 4. СОХРАНЕНИЕ РЕДАКТИРОВАНИЯ
saveEditBtn.addEventListener('click', async () => {
    const newTitle = editTitleInput.value.trim();
    
    if (!newTitle) {
        alert('Пожалуйста, введите название');
        return;
    }
    
    try {
        const response = await fetch(`/api/edit/${currentEditId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ title: newTitle })
        });
        
        if (response.ok) {
            editModal.style.display = 'none';
            loadLinks();
        } else {
            const data = await response.json();
            alert(`Ошибка: ${data.error}`);
        }
    } catch (error) {
        console.error('Error updating link:', error);
        alert('Произошла ошибка при обновлении');
    }
});

// 5. УДАЛЕНИЕ ССЫЛКИ
async function deleteLink(linkId) {
    if (!confirm('Вы уверены, что хотите удалить эту ссылку?')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/delete/${linkId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            loadLinks();
        } else {
            const data = await response.json();
            alert(`Ошибка: ${data.error}`);
        }
    } catch (error) {
        console.error('Error deleting link:', error);
        alert('Произошла ошибка при удалении');
    }
}

// Закрытие модального окна
closeModal.addEventListener('click', () => {
    editModal.style.display = 'none';
});

cancelEditBtn.addEventListener('click', () => {
    editModal.style.display = 'none';
});

// Закрытие модального окна при клике вне его
window.addEventListener('click', (event) => {
    if (event.target === editModal) {
        editModal.style.display = 'none';
    }
});

// Загрузка ссылок при загрузке страницы
document.addEventListener('DOMContentLoaded', loadLinks);

// Создание по нажатию Enter
originalUrlInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        createBtn.click();
    }
});

editTitleInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        saveEditBtn.click();
    }
});