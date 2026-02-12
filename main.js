// ========== AUTHENTICATION SYSTEM ==========
const USERS_KEY = 'planner_users'; // Store {username: hash}
const SESSION_USER = 'planner_current_user';
const SESSION_ROLE = 'planner_current_role';

// Simple hash function for password
function hashPassword(password) {
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
        const char = password.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return hash.toString(36);
}

// Global State
let currentUser = sessionStorage.getItem(SESSION_USER);
let currentRole = sessionStorage.getItem(SESSION_ROLE);
let appState = {
    hourly_plans: {},
    finance_history: [],
    quick_plans: [],
    habits: [],
    theme: 'dark'
};

// Check authentication on load
function checkAuth() {
    const users = JSON.parse(localStorage.getItem(USERS_KEY) || '{}');

    // Ensure admin exists on first run
    if (!users['admin']) {
        users['admin'] = hashPassword('admin123'); // Default admin password
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }

    const loginOverlay = document.getElementById('login-overlay');
    const mainApp = document.getElementById('main-app');
    const loginBtn = document.getElementById('login-btn');
    const loginUsername = document.getElementById('login-username');
    const loginPassword = document.getElementById('login-password');
    const loginTitle = document.getElementById('login-title');
    const loginMsg = document.getElementById('login-msg');

    if (currentUser) {
        showApp();
    } else {
        loginBtn.onclick = () => {
            const user = loginUsername.value.trim().toLowerCase();
            const pass = loginPassword.value.trim();

            if (!user || !pass) {
                showError("Barcha maydonlarni to'ldiring!");
                return;
            }

            if (users[user]) {
                if (users[user] === hashPassword(pass)) {
                    login(user, user === 'admin' ? 'admin' : 'user');
                } else {
                    showError("Parol noto'g'ri!");
                }
            } else {
                showError("Foydalanuvchi topilmadi. Admin bilan bog'laning!");
            }
        };

        // Enter key support
        loginPassword.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') loginBtn.click();
        });
    }

    function login(username, role) {
        currentUser = username;
        currentRole = role;
        sessionStorage.setItem(SESSION_USER, username);
        sessionStorage.setItem(SESSION_ROLE, role);
        showApp();
    }

    function showApp() {
        loginOverlay.style.display = 'none';
        mainApp.style.display = 'flex';
        loadUserState();
        init();
        showFeedback("Xush kelibsiz, " + currentUser + "!");
    }

    function showError(message) {
        loginMsg.textContent = message;
        loginMsg.style.color = '#ef4444';
        loginPassword.value = '';
        loginPassword.parentElement.classList.add('error-shake');
        setTimeout(() => {
            loginPassword.parentElement.classList.remove('error-shake');
            loginMsg.style.color = '';
            loginMsg.textContent = "Ilovaga kirish uchun parolni kiriting";
        }, 2000);
    }
}

// Load current user data
function loadUserState(username = currentUser) {
    const dataKey = `planner_data_${username}`;
    const savedData = localStorage.getItem(dataKey);
    if (savedData) {
        appState = JSON.parse(savedData);
    } else {
        appState = {
            hourly_plans: {},
            finance_history: [],
            quick_plans: [],
            habits: [],
            theme: 'dark'
        };
    }
}

// Save current user data
function saveUserState() {
    const dataKey = `planner_data_${currentUser}`;
    localStorage.setItem(dataKey, JSON.stringify(appState));
}

// Run auth check immediately
checkAuth();

// ========== STATE MANAGEMENT ==========
let displayDate = new Date();
let scheduleDate = new Date();

// DOM Elements
const navLinks = document.querySelectorAll('.nav-links li');
const tabContents = document.querySelectorAll('.tab-content');
const themeToggle = document.getElementById('theme-toggle');

// Initialize App
function init() {
    setupNavigation();
    setupTheme();
    updateDateDisplay();
    renderDashboard();
    renderHourlySchedule();
    renderCalendar();
    initCharts();
    renderFinance();
    renderHabits();
    setupHabits();
    renderHabits();
    setupHabits();
    setupQuickPlans();
    setupLogout();

    // Admin specific
    const adminNav = document.getElementById('admin-nav');
    if (adminNav) {
        if (currentRole === 'admin') {
            adminNav.style.display = 'flex';
        } else {
            adminNav.style.display = 'none';
        }
    }
}

// Navigation Logic
function setupNavigation() {
    navLinks.forEach(link => {
        link.onclick = () => {
            const targetTab = link.dataset.tab;
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            tabContents.forEach(content => {
                content.classList.remove('active');
                if (content.id === targetTab) content.classList.add('active');
            });
            document.getElementById('page-title').textContent =
                link.querySelector('span').textContent + " Bo'limi";

            if (targetTab === 'admin') renderAdminDashboard();
        };
    });
}

// Hourly Schedule Logic
function renderHourlySchedule() {
    const grid = document.getElementById('hourly-grid');
    if (!grid) return;

    // Use local date string YYYY-MM-DD
    const dateStr = [
        scheduleDate.getFullYear(),
        (scheduleDate.getMonth() + 1).toString().padStart(2, '0'),
        scheduleDate.getDate().toString().padStart(2, '0')
    ].join('-');
    const dayData = appState.hourly_plans[dateStr] || {};

    grid.innerHTML = '';
    const datePicker = document.getElementById('schedule-date-picker');
    if (datePicker) datePicker.value = dateStr;

    for (let h = 6; h <= 23; h++) {
        const timeStr = `${h.toString().padStart(2, '0')}:00`;
        const row = document.createElement('div');
        row.className = 'hour-row';
        row.innerHTML = `
            <div class="hour-time">${timeStr}</div>
            <input type="text" class="hour-task-input" 
                   placeholder="Vazifa kiriting..." 
                   value="${dayData[timeStr] || ''}"
                   data-time="${timeStr}">
        `;

        row.querySelector('input').addEventListener('blur', (e) => {
            saveHourlyTask(dateStr, e.target.dataset.time, e.target.value);
        });

        grid.appendChild(row);
    }
}

function saveHourlyTask(date, time, task) {
    if (!appState.hourly_plans[date]) appState.hourly_plans[date] = {};
    appState.hourly_plans[date][time] = task;
    saveUserState();
    updateDashboardProgress();
    renderCalendar();
}

const scheduleDatePicker = document.getElementById('schedule-date-picker');
if (scheduleDatePicker) {
    scheduleDatePicker.addEventListener('change', (e) => {
        scheduleDate = new Date(e.target.value);
        renderHourlySchedule();
    });
}

// Calendar Logic
function renderCalendar() {
    const daysContainer = document.getElementById('calendar-days');
    const monthYearText = document.getElementById('current-month-year');
    if (!daysContainer || !monthYearText) return;

    const year = displayDate.getFullYear();
    const month = displayDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    monthYearText.textContent = displayDate.toLocaleDateString('uz-UZ', { month: 'long', year: 'numeric' });
    daysContainer.innerHTML = '';

    let startOffset = firstDay === 0 ? 6 : firstDay - 1;
    for (let i = 0; i < startOffset; i++) daysContainer.innerHTML += '<div></div>';

    for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${year}-${(month + 1).toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
        const hasTasks = appState.hourly_plans[dateStr] && Object.values(appState.hourly_plans[dateStr]).some(v => v !== '');
        const isToday = new Date().toDateString() === new Date(year, month, d).toDateString();

        const dayEl = document.createElement('div');
        dayEl.className = `calendar-day ${isToday ? 'today' : ''}`;
        dayEl.innerHTML = `<span>${d}</span>${hasTasks ? '<div class="dot"></div>' : ''}`;
        dayEl.onclick = () => {
            scheduleDate = new Date(year, month, d);
            document.querySelector('[data-tab="schedule"]').click();
            renderHourlySchedule();
        };
        daysContainer.appendChild(dayEl);
    }
}

const prevBtn = document.getElementById('prev-month');
if (prevBtn) prevBtn.onclick = () => { displayDate.setMonth(displayDate.getMonth() - 1); renderCalendar(); };
const nextBtn = document.getElementById('next-month');
if (nextBtn) nextBtn.onclick = () => { displayDate.setMonth(displayDate.getMonth() + 1); renderCalendar(); };

// Finance Logic
const CATEGORIES = {
    income: ['Oylik', 'Biznes', 'Freelance', 'Sovg\'a', 'Boshqa'],
    expense: ['Oziq-ovqat', 'Transport', 'Uy-ro\'zg\'or', 'Kiyim-kechak', 'Sog\'liq', 'Ta\'lim', 'Ko\'ngilochar', 'Ijara', 'Boshqa']
};

let pieChart = null;
let barChart = null;
let categoryChart = null;

// Global function to update category dropdown
window.updateCategories = () => {
    const typeEl = document.getElementById('finance-type');
    const catSelect = document.getElementById('finance-category');
    if (!catSelect || !typeEl) return;

    const type = typeEl.value;
    const currentVal = catSelect.value;

    catSelect.innerHTML = '';
    CATEGORIES[type].forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat;
        catSelect.appendChild(opt);
    });
};

function initCharts() {
    const pieCtx = document.getElementById('pieChart');
    const barCtx = document.getElementById('barChart');
    const catCtx = document.getElementById('categoryChart');

    if (!pieCtx || !barCtx) return;

    if (pieChart) pieChart.destroy();
    if (barChart) barChart.destroy();
    if (categoryChart) categoryChart.destroy();

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#94a3b8' : '#64748b';

    // 1. Pie Chart (Income vs Expense)
    pieChart = new Chart(pieCtx, {
        type: 'doughnut',
        data: {
            labels: ['Kirim', 'Chiqim'],
            datasets: [{ data: [1, 0], backgroundColor: ['#10b981', '#ef4444'], borderWidth: 0 }]
        },
        options: {
            responsive: true,
            plugins: { legend: { position: 'bottom', labels: { color: textColor } } }
        }
    });

    // 2. Bar Chart (Monthly Trend)
    barChart = new Chart(barCtx, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [
                { label: 'Kirim', data: [], backgroundColor: '#10b981' },
                { label: 'Chiqim', data: [], backgroundColor: '#ef4444' }
            ]
        },
        options: {
            responsive: true,
            plugins: { legend: { labels: { color: textColor } } },
            scales: {
                y: { ticks: { color: textColor } },
                x: { ticks: { color: textColor } }
            }
        }
    });

    // 3. Category Chart (Expense Breakdown)
    if (catCtx) {
        categoryChart = new Chart(catCtx, {
            type: 'polarArea', // or 'doughnut'
            data: {
                labels: [],
                datasets: [{
                    data: [],
                    backgroundColor: [
                        '#f472b6', '#38bdf8', '#fbbf24', '#a78bfa',
                        '#34d399', '#f87171', '#60a5fa', '#c084fc'
                    ],
                    borderWidth: 1,
                    borderColor: isDark ? '#1e293b' : '#fff'
                }]
            },
            options: {
                responsive: true,
                plugins: { legend: { position: 'right', labels: { color: textColor, boxWidth: 12 } } },
                scales: { r: { grid: { color: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' } } }
            }
        });
    }
}

function updateCharts(totalInc, totalExp) {
    if (pieChart) {
        pieChart.data.datasets[0].data = [totalInc || 0, totalExp || 0];
        pieChart.update();
    }

    if (barChart && appState.finance_history.length > 0) {
        const monthlyData = calculateMonthlyData(appState.finance_history);
        barChart.data.labels = monthlyData.labels;
        barChart.data.datasets[0].data = monthlyData.income;
        barChart.data.datasets[1].data = monthlyData.expense;
        barChart.update();
    }

    if (categoryChart) {
        // Filter only expenses and group by category
        const expenses = appState.finance_history.filter(i => i.type === 'expense');
        const catMap = {};
        expenses.forEach(i => {
            const cat = i.category || 'Boshqa';
            catMap[cat] = (catMap[cat] || 0) + Number(i.amount);
        });

        categoryChart.data.labels = Object.keys(catMap);
        categoryChart.data.datasets[0].data = Object.values(catMap);
        categoryChart.update();
    }
}

function calculateMonthlyData(history) {
    const months = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyun', 'Iyul', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
    const income = new Array(12).fill(0);
    const expense = new Array(12).fill(0);

    history.forEach(item => {
        const date = new Date(item.createdAt || Date.now());
        const month = date.getMonth();
        if (item.type === 'income') income[month] += Number(item.amount);
        else expense[month] += Number(item.amount);
    });

    const currentMonth = new Date().getMonth();
    const last6Months = [];
    for (let i = 5; i >= 0; i--) last6Months.push((currentMonth - i + 12) % 12);

    return {
        income: last6Months.map(i => income[i]),
        expense: last6Months.map(i => expense[i]),
        labels: last6Months.map(i => months[i])
    };
}

function renderFinance() {
    const list = document.getElementById('finance-list');
    const totalIncEl = document.getElementById('total-income');
    const totalExpEl = document.getElementById('total-expense');

    // Ensure categories are loaded
    if (document.getElementById('finance-category') && document.getElementById('finance-category').options.length === 0) {
        updateCategories();
    }

    if (!list) return;

    list.innerHTML = '';
    let totalInc = 0;
    let totalExp = 0;

    appState.finance_history.forEach((item) => {
        if (item.type === 'income') totalInc += Number(item.amount);
        else totalExp += Number(item.amount);

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${item.date}</td>
            <td><span class="tag">${item.category || item.type}</span></td>
            <td>${item.desc}</td>
            <td class="${item.type}-text">${item.type === 'income' ? '+' : '-'}${Number(item.amount).toLocaleString()}</td>
            <td>
                <button onclick="deleteFinanceItem(${item.id})" style="background:none; border:none; color:var(--danger-color); cursor:pointer;">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        list.appendChild(row);
    });

    if (totalIncEl) totalIncEl.textContent = `${totalInc.toLocaleString()} so'm`;
    if (totalExpEl) totalExpEl.textContent = `${totalExp.toLocaleString()} so'm`;

    updateFinanceSummary(totalInc, totalExp);
    updateCharts(totalInc, totalExp);
}

// Add Finance Item
const addFinanceBtn = document.getElementById('add-finance-btn');
if (addFinanceBtn) {
    addFinanceBtn.onclick = () => {
        const amount = document.getElementById('finance-amount').value;
        const desc = document.getElementById('finance-desc').value;
        const type = document.getElementById('finance-type').value;
        const category = document.getElementById('finance-category').value;

        if (amount && desc) {
            appState.finance_history.unshift({
                id: Date.now(),
                date: new Date().toLocaleDateString(),
                createdAt: new Date().toISOString(),
                amount, desc, type, category
            });
            saveUserState();
            document.getElementById('finance-amount').value = '';
            document.getElementById('finance-desc').value = '';
            renderFinance();
            showFeedback("Ma'lumot saqlandi!");
        } else {
            showFeedback("Summa va izohni kiriting!", true);
        }
    };
}

// Delete Finance Item
window.deleteFinanceItem = (id) => {
    if (!confirm("Bu yozuvni o'chirmoqchimisiz?")) return;
    appState.finance_history = appState.finance_history.filter(item => item.id !== id);
    saveUserState();
    renderFinance();
    showFeedback("O'chirildi!");
};

// Admin Dashboard Rendering
function renderAdminDashboard() {
    const users = JSON.parse(localStorage.getItem(USERS_KEY) || '{}');
    const userList = document.getElementById('admin-user-list');
    const totalUsersEl = document.getElementById('total-users-count');
    const adminIncEl = document.getElementById('admin-total-income');
    const adminExpEl = document.getElementById('admin-total-expense');

    // Create User Handler
    const createUserBtn = document.getElementById('create-user-btn');
    if (createUserBtn) {
        createUserBtn.onclick = () => {
            const newName = document.getElementById('new-username').value.trim().toLowerCase();
            const newPass = document.getElementById('new-password').value.trim();

            if (newName.length < 3 || newPass.length < 4) {
                showFeedback("Login kamida 3, parol 4 ta belgi bo'lsin!", true); // true for error? Need to support it or use existing toast
                return;
            }

            const currentUsers = JSON.parse(localStorage.getItem(USERS_KEY) || '{}');
            if (currentUsers[newName]) {
                showFeedback("Bu foydalanuvchi allaqachon mavjud!");
                return;
            }

            currentUsers[newName] = hashPassword(newPass);
            localStorage.setItem(USERS_KEY, JSON.stringify(currentUsers));

            document.getElementById('new-username').value = '';
            document.getElementById('new-password').value = '';
            showFeedback("Yangi foydalanuvchi qo'shildi!");
            renderAdminDashboard(); // Refresh list
        };
    }

    if (!userList) return;

    userList.innerHTML = '';
    let sysTotalInc = 0;
    let sysTotalExp = 0;
    const usernames = Object.keys(users);

    usernames.forEach(user => {
        const dataKey = `planner_data_${user}`;
        const data = JSON.parse(localStorage.getItem(dataKey) || '{"finance_history":[]}');

        let uInc = 0, uExp = 0;
        data.finance_history.forEach(f => {
            if (f.type === 'income') uInc += Number(f.amount);
            else uExp += Number(f.amount);
        });

        sysTotalInc += uInc;
        sysTotalExp += uExp;

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>
                <div class="user-info" style="display:flex; align-items:center; gap:10px;">
                   <div style="width:30px;height:30px;background:var(--accent-color);border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;color:white;">${user[0].toUpperCase()}</div>
                   <span>${user}</span>
                </div>
            </td>
            <td><span style="font-size:0.85rem; padding:2px 8px; border-radius:12px; background:${user === 'admin' ? '#3b82f6' : '#10b981'}; color:white;">${user === 'admin' ? 'Admin' : 'Foydalanuvchi'}</span></td>
            <td>
                <button class="glass" style="padding:5px 10px;font-size:0.8rem;cursor:pointer;" onclick="viewAsUser('${user}')"><i class="fas fa-eye"></i> Kirish</button>
                ${user !== 'admin' ? `<button class="glass" style="padding:5px 10px;font-size:0.8rem;cursor:pointer;color:#ef4444;margin-left:5px;" onclick="deleteUser('${user}')"><i class="fas fa-trash"></i></button>` : ''}
            </td>
        `;
        userList.appendChild(row);
    });

    if (totalUsersEl) totalUsersEl.textContent = usernames.length;
    if (adminIncEl) adminIncEl.textContent = `${sysTotalInc.toLocaleString()} so'm`;
    if (adminExpEl) adminExpEl.textContent = `${sysTotalExp.toLocaleString()} so'm`;
}

// Delete User Function
window.deleteUser = (username) => {
    if (!confirm(username + " ni o'chirmoqchimisiz? Barcha ma'lumotlari o'chib ketadi!")) return;

    const users = JSON.parse(localStorage.getItem(USERS_KEY) || '{}');
    delete users[username];
    localStorage.setItem(USERS_KEY, JSON.stringify(users));

    localStorage.removeItem(`planner_data_${username}`);
    renderAdminDashboard();
    showFeedback("Foydalanuvchi o'chirildi.");
};

// Global viewer function
window.viewAsUser = (username) => {
    loadUserState(username);
    init(); // Re-init with target user's data
    document.querySelector('[data-tab="dashboard"]').click();
    document.getElementById('page-title').textContent = `${username} (Kuzatilmoqda)`;

    // Create return button
    if (!document.getElementById('return-admin')) {
        const btn = document.createElement('button');
        btn.id = 'return-admin';
        btn.style = 'position:fixed; bottom:80px; right:20px; z-index:100; background:var(--danger-color); color:white; border:none; padding:10px 20px; border-radius:30px; cursor:pointer; box-shadow:0 10px 20px rgba(0,0,0,0.3);';
        btn.innerHTML = '<i class="fas fa-undo"></i> Adminlikka qaytish';
        btn.onclick = () => {
            loadUserState(currentUser);
            init();
            btn.remove();
        };
        document.body.appendChild(btn);
    }
};

// Utilities
// Utilities
function showFeedback(msg, isError = false) {
    const toast = document.createElement('div');
    const bg = isError ? 'background: #ef4444;' : 'background:var(--accent-gradient);';
    toast.style = `position:fixed; top:20px; left:50%; transform:translateX(-50%); ${bg} color:white; padding:10px 30px; border-radius:50px; z-index:10000; font-weight:600; box-shadow:0 10px 30px rgba(0,0,0,0.2); animation: fadeIn 0.3s;`;
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = '0.5s';
        setTimeout(() => toast.remove(), 500);
    }, 2000);
}

// Dashboard Summary
function renderDashboard() {
    updateDateDisplay();
    updateDashboardProgress();
    updateDashboardProgress();
    renderFinance();
    renderQuickPlans();
    renderHabits();
}

function updateDateDisplay() {
    const display = document.getElementById('date-display');
    if (display) display.textContent = new Date().toLocaleDateString('uz-UZ', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

function updateFinanceSummary(inc, exp) {
    const balanceFill = document.getElementById('balance-fill');
    if (balanceFill) {
        const ratio = inc === 0 ? 0 : Math.min((exp / inc) * 100, 100);
        balanceFill.style.width = `${100 - ratio}%`;
    }
}

function updateDashboardProgress() {
    const textEl = document.getElementById('today-progress-text');
    if (!textEl) return;

    // Use local date for progress
    const now = new Date();
    const dateStr = [
        now.getFullYear(),
        (now.getMonth() + 1).toString().padStart(2, '0'),
        now.getDate().toString().padStart(2, '0')
    ].join('-');

    const dayData = appState.hourly_plans[dateStr] || {};
    const filled = Object.values(dayData).filter(v => v !== '').length;
    textEl.textContent = `${Math.round((filled / 18) * 100)}%`;
}

// Theme
function setupTheme() {
    document.documentElement.setAttribute('data-theme', appState.theme);
    if (themeToggle) {
        themeToggle.onclick = () => {
            appState.theme = appState.theme === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', appState.theme);
            saveUserState();
            initCharts(); // Redraw charts with new colors
        };
    }
}

// Quick Plans Logic
function setupQuickPlans() {
    const input = document.getElementById('quick-task-input');
    const btn = document.getElementById('quick-add-btn');

    if (btn && input) {
        btn.onclick = () => addQuickTask();
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') addQuickTask();
        });
    }
}

function addQuickTask() {
    const input = document.getElementById('quick-task-input');
    const text = input.value.trim();
    if (!text) return;

    appState.quick_plans.unshift({
        id: Date.now(),
        text: text,
        completed: false
    });
    saveUserState();
    input.value = '';
    renderQuickPlans();
    showFeedback("Reja qo'shildi!");
}

function renderQuickPlans() {
    const list = document.getElementById('quick-task-list');
    if (!list) return;

    list.innerHTML = '';
    appState.quick_plans.forEach(task => {
        const li = document.createElement('li');
        li.className = `task-item ${task.completed ? 'completed' : ''}`;
        li.style = "display: flex; align-items: center; justify-content: space-between; background: rgba(255,255,255,0.05); padding: 10px; border-radius: 8px; margin-bottom: 5px;";
        li.innerHTML = `
            <div style="display:flex; align-items:center; gap:10px; flex:1;" onclick="toggleQuickTask(${task.id})">
                <div style="width:20px; height:20px; border:2px solid var(--accent-color); border-radius:50%; display:flex; align-items:center; justify-content:center;">
                    ${task.completed ? '<div style="width:12px; height:12px; background:var(--accent-color); border-radius:50%;"></div>' : ''}
                </div>
                <span style="text-decoration: ${task.completed ? 'line-through' : 'none'}; opacity: ${task.completed ? 0.6 : 1};">${task.text}</span>
            </div>
            <button onclick="deleteQuickTask(${task.id})" style="background:none; border:none; color:var(--danger-color); cursor:pointer;"><i class="fas fa-trash"></i></button>
        `;
        list.appendChild(li);
    });
}

window.toggleQuickTask = (id) => {
    const task = appState.quick_plans.find(t => t.id === id);
    if (task) {
        task.completed = !task.completed;
        saveUserState();
        renderQuickPlans();
        if (task.completed) {
            confetti({
                particleCount: 100,
                spread: 70,
                origin: { y: 0.6 }
            });
        }
    }
};

window.deleteQuickTask = (id) => {
    if (!confirm("O'chirilsinmi?")) return;
    appState.quick_plans = appState.quick_plans.filter(t => t.id !== id);
    saveUserState();
    renderQuickPlans();
};

// Logout Logic
function setupLogout() {
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.onclick = () => {
            if (confirm("Chiqishni xohlaysizmi?")) {
                sessionStorage.removeItem(SESSION_USER);
                sessionStorage.removeItem(SESSION_ROLE);
                location.reload();
            }
        };
    }
}

// Habits Logic
function setupHabits() {
    const btn = document.getElementById('add-habit-btn');
    const input = document.getElementById('habit-input');

    if (btn && input) {
        btn.onclick = () => {
            const title = input.value.trim();
            if (title) {
                if (!appState.habits) appState.habits = [];
                appState.habits.unshift({
                    id: Date.now(),
                    title: title,
                    history: {}
                });
                saveUserState();
                input.value = '';
                renderHabits();
                showFeedback("Yangi odat qo'shildi! 🔥");
            }
        };

        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') btn.click();
        });
    }
}

function renderHabits() {
    const list = document.getElementById('habits-list');
    if (!list) return;

    if (!appState.habits) appState.habits = [];

    list.innerHTML = '';
    const today = new Date();
    const todayStr = [
        today.getFullYear(),
        (today.getMonth() + 1).toString().padStart(2, '0'),
        today.getDate().toString().padStart(2, '0')
    ].join('-');

    appState.habits.forEach(habit => {
        const isDoneToday = habit.history && habit.history[todayStr];
        const streak = calculateStreak(habit, todayStr);

        const card = document.createElement('div');
        card.className = 'habit-card';
        card.style = "position: relative;";
        card.innerHTML = `
            <div style="position: absolute; top: 10px; right: 10px; cursor: pointer; color: var(--danger-color);" onclick="deleteHabit(${habit.id})">
                <i class="fas fa-times"></i>
            </div>
            <div class="habit-header">
                <div class="habit-title">${habit.title}</div>
                <div class="streak-badge"><i class="fas fa-fire"></i> ${streak} kun</div>
            </div>
            <div class="habit-stats" style="display: flex; gap: 5px; margin-bottom: 15px;">
                ${getLast7DaysHTML(habit)}
            </div>
            <div class="habit-action">
                <button class="check-habit-btn ${isDoneToday ? 'completed' : ''}" onclick="toggleHabit(${habit.id})" style="width: 100%; padding: 10px; border-radius: 8px; border: none; font-weight: 600; cursor: pointer; background: ${isDoneToday ? 'var(--success-color)' : 'rgba(255,255,255,0.05)'}; color: ${isDoneToday ? 'white' : 'var(--text-secondary)'};">
                    <i class="fas ${isDoneToday ? 'fa-check-circle' : 'fa-circle'}"></i> 
                    ${isDoneToday ? 'Bajarildi' : 'Bugun bajarish'}
                </button>
            </div>
        `;
        list.appendChild(card);
    });
}

function getLast7DaysHTML(habit) {
    let html = '';
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const dateStr = [
            d.getFullYear(),
            (d.getMonth() + 1).toString().padStart(2, '0'),
            d.getDate().toString().padStart(2, '0')
        ].join('-');

        const isDone = habit.history && habit.history[dateStr];
        html += `<div class="habit-day ${isDone ? 'done' : ''}" style="width: 25px; height: 25px; border-radius: 5px; background: ${isDone ? 'var(--success-color)' : 'rgba(255,255,255,0.05)'}; display: flex; align-items: center; justify-content: center; font-size: 0.7rem;">${d.getDate()}</div>`;
    }
    return html;
}

function calculateStreak(habit, todayStr) {
    if (!habit.history) return 0;
    let streak = 0;

    // Check if done today to include in streak
    let currentCheck = new Date();

    // Check consecutive days backwards
    for (let i = 0; i < 365; i++) {
        const dateStr = [
            currentCheck.getFullYear(),
            (currentCheck.getMonth() + 1).toString().padStart(2, '0'),
            currentCheck.getDate().toString().padStart(2, '0')
        ].join('-');

        if (habit.history[dateStr]) {
            streak++;
        } else {
            // Include today if checked, but allow missing 'today' if checking yesterday
            if (i === 0 && !habit.history[dateStr]) {
                // do nothing, just move to yesterday
            } else {
                break;
            }
        }
        currentCheck.setDate(currentCheck.getDate() - 1);
    }
    return streak;
}

window.toggleHabit = (id) => {
    const habit = appState.habits.find(h => h.id === id);
    if (!habit) return;

    if (!habit.history) habit.history = {};

    const today = new Date();
    const dateStr = [
        today.getFullYear(),
        (today.getMonth() + 1).toString().padStart(2, '0'),
        today.getDate().toString().padStart(2, '0')
    ].join('-');

    if (habit.history[dateStr]) {
        delete habit.history[dateStr];
    } else {
        habit.history[dateStr] = true;
        confetti({
            particleCount: 50,
            spread: 60,
            origin: { y: 0.7 }
        });
    }
    saveUserState();
    renderHabits();
};

window.deleteHabit = (id) => {
    if (!confirm("Odatni o'chirib tashlaysizmi?")) return;
    appState.habits = appState.habits.filter(h => h.id !== id);
    saveUserState();
    renderHabits();
};
