// 待办事项应用
class TodoApp {
    constructor() {
        this.todos = JSON.parse(localStorage.getItem('todos')) || [];
        this.currentFilter = 'all';
        this.editingId = null;
        this.countdownInterval = null;

        // 检查是否需要复制昨天的未完成任务
        this.checkAndCopyYesterdayTasks();

        this.initializeElements();
        this.setupEventListeners();
        this.render();
        this.updateStats();
        this.startCountdown();
    }

    initializeElements() {
        // 输入和按钮
        this.todoInput = document.getElementById('todoInput');
        this.addBtn = document.getElementById('addBtn');
        this.todoList = document.getElementById('todoList');

        // 筛选按钮
        this.filterBtns = document.querySelectorAll('.filter-btn');

        // 统计元素
        this.totalCountEl = document.getElementById('totalCount');
        this.pendingCountEl = document.getElementById('pendingCount');
        this.completedCountEl = document.getElementById('completedCount');

        // 倒计时元素
        this.countdownTimer = document.getElementById('countdownTimer');
        this.countdownTime = document.getElementById('countdownTime');

        // 操作按钮
        this.clearCompletedBtn = document.getElementById('clearCompleted');

        // 模态框元素
        this.editModal = document.getElementById('editModal');
        this.editInput = document.getElementById('editInput');
        this.cancelEditBtn = document.getElementById('cancelEdit');
        this.saveEditBtn = document.getElementById('saveEdit');
    }

    setupEventListeners() {
        // 添加待办事项
        this.addBtn.addEventListener('click', () => this.addTodo());
        this.todoInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addTodo();
        });

        // 筛选按钮
        this.filterBtns.forEach(btn => {
            btn.addEventListener('click', () => this.setFilter(btn.dataset.filter));
        });

        // 清除已完成
        this.clearCompletedBtn.addEventListener('click', () => this.clearCompleted());

        // 保存清单

        // 编辑模态框
        this.cancelEditBtn.addEventListener('click', () => this.closeEditModal());
        this.saveEditBtn.addEventListener('click', () => this.saveEdit());

        // 点击模态框外部关闭
        this.editModal.addEventListener('click', (e) => {
            if (e.target === this.editModal) this.closeEditModal();
        });
    }

    // 生成唯一ID
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    // 获取YYYY-MM-DD格式的日期
    getFormattedDate(date = new Date()) {
        // 处理字符串日期
        if (typeof date === 'string') {
            date = new Date(date);
        }
        const year = date.getFullYear();
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const day = date.getDate().toString().padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    // 获取任务的日期（优先使用date字段，否则使用createdAt）
    getTodoDate(todo) {
        if (todo.date) {
            return todo.date;
        }
        // 从createdAt推断日期
        if (todo.createdAt) {
            return this.getFormattedDate(todo.createdAt);
        }
        // 默认返回今天
        return this.getFormattedDate();
    }

    // 获取昨天的日期
    getYesterdayDate() {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        return this.getFormattedDate(yesterday);
    }

    // 检查并复制昨天的未完成任务
    checkAndCopyYesterdayTasks() {
        const today = this.getFormattedDate();
        const yesterday = this.getYesterdayDate();

        // 数据迁移：为没有date字段的任务添加date字段
        let needsSave = false;
        this.todos.forEach(todo => {
            if (!todo.date) {
                todo.date = this.getTodoDate(todo);
                needsSave = true;
            }
        });
        if (needsSave) {
            this.saveToLocalStorage();
        }

        // 获取上次处理日期
        const lastProcessedDate = localStorage.getItem('lastProcessedDate');

        // 如果今天已经处理过，直接返回
        if (lastProcessedDate === today) {
            return;
        }

        // 获取昨天的未完成任务
        const yesterdayIncompleteTasks = this.todos.filter(todo =>
            this.getTodoDate(todo) === yesterday && !todo.completed
        );

        if (yesterdayIncompleteTasks.length === 0) {
            // 没有未完成的任务，直接更新处理日期
            localStorage.setItem('lastProcessedDate', today);
            return;
        }

        // 复制昨天的未完成任务到今天
        let copiedCount = 0;
        yesterdayIncompleteTasks.forEach(originalTodo => {
            // 创建新任务（新ID，今天的日期）
            const newTodo = {
                id: this.generateId(),
                text: originalTodo.text,
                completed: false,
                createdAt: new Date().toISOString(),
                date: today,
                copiedFrom: originalTodo.id // 记录是从哪个任务复制的
            };

            this.todos.unshift(newTodo);
            copiedCount++;
        });

        // 保存并更新处理日期
        this.saveToLocalStorage();
        localStorage.setItem('lastProcessedDate', today);

        // 显示通知
        if (copiedCount > 0) {
            this.showNotification(`已将${copiedCount}个昨天的未完成任务添加到今天`, 'info');
        }
    }

    // 添加待办事项
    addTodo() {
        const text = this.todoInput.value.trim();
        if (!text) {
            this.showNotification('请输入待办事项内容！', 'warning');
            return;
        }

        const todo = {
            id: this.generateId(),
            text: text,
            completed: false,
            createdAt: new Date().toISOString(),
            date: this.getFormattedDate() // 添加日期字段
        };

        this.todos.unshift(todo);
        this.todoInput.value = '';
        this.saveToLocalStorage();
        this.render();
        this.updateStats();
        this.showNotification('待办事项已添加！', 'success');
    }

    // 切换完成状态
    toggleTodo(id) {
        const todo = this.todos.find(t => t.id === id);
        if (todo) {
            todo.completed = !todo.completed;
            this.saveToLocalStorage();
            this.render();
            this.updateStats();
            this.showNotification(`任务已标记为${todo.completed ? '完成' : '待完成'}`, 'info');
        }
    }

    // 删除待办事项
    deleteTodo(id) {
        if (!confirm('确定要删除这个待办事项吗？')) return;

        this.todos = this.todos.filter(t => t.id !== id);
        this.saveToLocalStorage();
        this.render();
        this.updateStats();
        this.showNotification('待办事项已删除！', 'info');
    }

    // 打开编辑模态框
    openEditModal(id) {
        const todo = this.todos.find(t => t.id === id);
        if (!todo) return;

        this.editingId = id;
        this.editInput.value = todo.text;
        this.editModal.style.display = 'flex';
        this.editInput.focus();
    }

    // 关闭编辑模态框
    closeEditModal() {
        this.editModal.style.display = 'none';
        this.editingId = null;
        this.editInput.value = '';
    }

    // 保存编辑
    saveEdit() {
        const text = this.editInput.value.trim();
        if (!text) {
            this.showNotification('待办事项内容不能为空！', 'warning');
            return;
        }

        const todo = this.todos.find(t => t.id === this.editingId);
        if (todo) {
            todo.text = text;
            this.saveToLocalStorage();
            this.render();
            this.closeEditModal();
            this.showNotification('待办事项已更新！', 'success');
        }
    }

    // 设置筛选
    setFilter(filter) {
        this.currentFilter = filter;

        // 更新筛选按钮状态
        this.filterBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === filter);
        });

        this.render();
    }

    // 获取筛选后的待办事项
    getFilteredTodos() {
        switch (this.currentFilter) {
            case 'pending':
                return this.todos.filter(t => !t.completed);
            case 'completed':
                return this.todos.filter(t => t.completed);
            default:
                return this.todos;
        }
    }

    // 清除已完成
    clearCompleted() {
        const completedCount = this.todos.filter(t => t.completed).length;
        if (completedCount === 0) {
            this.showNotification('没有已完成的任务！', 'info');
            return;
        }

        if (!confirm(`确定要清除${completedCount}个已完成的任务吗？`)) return;

        this.todos = this.todos.filter(t => !t.completed);
        this.saveToLocalStorage();
        this.render();
        this.updateStats();
        this.showNotification(`已清除${completedCount}个已完成的任务！`, 'success');
    }

    // 保存到本地存储
    saveToLocalStorage() {
        localStorage.setItem('todos', JSON.stringify(this.todos));
    }

    // 更新统计信息
    updateStats() {
        const total = this.todos.length;
        const completed = this.todos.filter(t => t.completed).length;
        const pending = total - completed;

        this.totalCountEl.textContent = total;
        this.pendingCountEl.textContent = pending;
        this.completedCountEl.textContent = completed;
    }

    // 显示通知
    showNotification(message, type = 'info') {
        // 移除现有的通知
        const existingNotification = document.querySelector('.notification');
        if (existingNotification) existingNotification.remove();

        // 创建新通知
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i>
            <span>${message}</span>
        `;

        // 添加到页面
        document.body.appendChild(notification);

        // 显示通知
        setTimeout(() => notification.classList.add('show'), 10);

        // 自动隐藏
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    // 渲染待办事项列表
    render() {
        const filteredTodos = this.getFilteredTodos();

        if (filteredTodos.length === 0) {
            let message = '';
            switch (this.currentFilter) {
                case 'pending':
                    message = '没有待完成的任务';
                    break;
                case 'completed':
                    message = '没有已完成的任务';
                    break;
                default:
                    message = '暂无待办事项';
            }

            this.todoList.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-clipboard-list"></i>
                    <h3>${message}</h3>
                    <p>${this.currentFilter === 'all' ? '添加您的第一个任务开始吧！' : '尝试切换筛选条件'}</p>
                </div>
            `;
            return;
        }

        this.todoList.innerHTML = filteredTodos.map(todo => `
            <div class="todo-item ${todo.completed ? 'completed' : ''}" data-id="${todo.id}">
                <div class="todo-checkbox ${todo.completed ? 'checked' : ''}"
                     onclick="todoApp.toggleTodo('${todo.id}')"></div>
                <div class="todo-text"
                     ondblclick="todoApp.toggleTodo('${todo.id}')"
                     onclick="todoApp.openEditModal('${todo.id}')">
                    ${this.escapeHtml(todo.text)}
                </div>
                <div class="todo-actions">
                    <button class="todo-btn edit-btn" onclick="todoApp.openEditModal('${todo.id}')">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="todo-btn delete-btn" onclick="todoApp.deleteTodo('${todo.id}')">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </div>
            </div>
        `).join('');
    }

    // 转义HTML防止XSS
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // 启动倒计时
    startCountdown() {
        const updateCountdown = () => {
            const now = new Date();
            const endOfDay = new Date();
            endOfDay.setHours(23, 59, 59, 999);

            const diff = endOfDay - now;

            if (diff <= 0) {
                // 今天已结束
                this.countdownTime.textContent = '00:00:00';
                this.countdownTimer.className = 'countdown-timer urgent';
                return;
            }

            // 计算小时、分钟、秒
            const hours = Math.floor(diff / (1000 * 60 * 60));
            const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((diff % (1000 * 60)) / 1000);

            // 格式化时间
            const timeStr = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            this.countdownTime.textContent = timeStr;

            // 根据剩余时间更新样式
            if (hours < 2) {
                // 少于2小时：紧急红色
                this.countdownTimer.className = 'countdown-timer urgent';
            } else if (hours < 6) {
                // 少于6小时：警告橙色
                this.countdownTimer.className = 'countdown-timer warning';
            } else {
                // 充足时间：绿色
                this.countdownTimer.className = 'countdown-timer';
            }
        };

        // 初始更新
        updateCountdown();

        // 每秒更新一次
        this.countdownInterval = setInterval(updateCountdown, 1000);
    }
}

// 初始化应用
let todoApp;

document.addEventListener('DOMContentLoaded', () => {
    todoApp = new TodoApp();
    window.todoApp = todoApp; // 全局访问

    // 添加通知样式
    const style = document.createElement('style');
    style.textContent = `
        .notification {
            position: fixed;
            top: 20px;
            right: 20px;
            background: white;
            padding: 15px 20px;
            border-radius: 10px;
            box-shadow: 0 5px 15px rgba(0, 0, 0, 0.2);
            display: flex;
            align-items: center;
            gap: 10px;
            z-index: 10000;
            transform: translateX(150%);
            transition: transform 0.3s ease-out;
            max-width: 400px;
        }

        .notification.show {
            transform: translateX(0);
        }

        .notification.success {
            border-left: 4px solid #4CAF50;
        }

        .notification.warning {
            border-left: 4px solid #FFC107;
        }

        .notification.info {
            border-left: 4px solid #2196F3;
        }

        .notification i {
            font-size: 1.2rem;
        }

        .notification.success i {
            color: #4CAF50;
        }

        .notification.warning i {
            color: #FFC107;
        }

        .notification.info i {
            color: #2196F3;
        }
    `;
    document.head.appendChild(style);
});

// 全局访问（在DOMContentLoaded中设置）