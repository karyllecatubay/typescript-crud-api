const STORAGE_KEY = 'ipt_demo_v2';
const API_URL = 'http://localhost:4000';  
let currentUser = null;
let editingItemId = null;

window.db = {
    accounts: [],
    departments: [],
    employees: [],
    requests: []
};

function getAuthHeader() {
    const token = sessionStorage.getItem('authToken');
    return token ? { Authorization: `Bearer ${token}` } : {};
}

// ============================================
// INITIALIZATION
// ============================================
document.addEventListener('DOMContentLoaded', async function() {
    
    await checkAuthOnLoad();
    setupEventListeners();
    if (!window.location.hash) window.location.hash = '#/';
    handleRouting();
});

// ============================================
// AUTH
// ============================================

async function checkAuthOnLoad() {
    const token = sessionStorage.getItem('authToken');
    if (token) {
        try {
            const res = await fetch(`${API_URL}/api/profile`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setAuthState(true, data);
            } else {
                sessionStorage.removeItem('authToken');
            }
        } catch (e) {
            sessionStorage.removeItem('authToken');
        }
    }
}

function setAuthState(isAuth, user = null) {
    currentUser = user;
    const body = document.body;
    if (isAuth && user) {
        body.classList.remove('not-authenticated');
        body.classList.add('authenticated');
        body.classList.toggle('is-admin', user.role === 'Admin');
        const displayName = (user.firstName && user.lastName)
            ? user.firstName + ' ' + user.lastName
            : (user.email || 'User');
        document.getElementById('navbar-username').textContent = displayName;
        
        // Load data from backend after login
        if (user.role === 'Admin') {
            loadDepartments();
            loadEmployees();
            loadAccounts();
        }
        loadRequests();
    } else {
        body.classList.remove('authenticated', 'is-admin');
        body.classList.add('not-authenticated');
        currentUser = null;
    }
}

// Load data from backend
async function loadDepartments() {
    try {
        const res = await fetch(`${API_URL}/api/departments`, {
            headers: getAuthHeader()
        });
        if (res.ok) {
            window.db.departments = await res.json();
            renderDepartments();
        }
    } catch (err) {
        console.error('Failed to load departments:', err);
    }
}

async function loadEmployees() {
    try {
        const res = await fetch(`${API_URL}/api/employees`, {
            headers: getAuthHeader()
        });
        if (res.ok) {
            window.db.employees = await res.json();
            renderEmployees();
        }
    } catch (err) {
        console.error('Failed to load employees:', err);
    }
}

async function loadAccounts() {
    try {
        const res = await fetch(`${API_URL}/api/users`, {
            headers: getAuthHeader()
        });
        if (res.ok) {
            window.db.accounts = await res.json();
            renderAccounts();
        }
    } catch (err) {
        console.error('Failed to load accounts:', err);
    }
}

async function loadRequests() {
    try {
        const res = await fetch(`${API_URL}/api/requests`, {
            headers: getAuthHeader()
        });
        if (res.ok) {
            window.db.requests = await res.json();
            renderRequests();
        }
    } catch (err) {
        console.error('Failed to load requests:', err);
    }
}

// ============================================
// ROUTING
// ============================================
function navigateTo(hash) { window.location.hash = hash; }

function handleRouting() {
    const hash = window.location.hash || '#/';
    const route = hash.substring(2);
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

    const protectedRoutes = ['profile','employees','departments','accounts','requests'];
    const adminRoutes     = ['employees','departments','accounts'];

    if (protectedRoutes.includes(route) && !currentUser) {
        showToast('Please login to access this page', 'warning');
        navigateTo('#/login'); return;
    }
    if (adminRoutes.includes(route) && currentUser?.role !== 'Admin') {
        showToast('Admin access required', 'danger');
        navigateTo('#/'); return;
    }

    const pageMap = {
        '': 'home-page', 'home': 'home-page', 'register': 'register-page',
        'verify-email': 'verify-email-page', 'login': 'login-page',
        'profile': 'profile-page', 'employees': 'employees-page',
        'departments': 'departments-page', 'accounts': 'accounts-page',
        'requests': 'requests-page'
    };
    const pageId = pageMap[route] || 'home-page';

    if (route === 'verify-email') displayVerifyEmail();
    if (route === 'profile')      renderProfile();
    if (route === 'employees')    renderEmployees();
    if (route === 'departments')  renderDepartments();
    if (route === 'accounts')     renderAccounts();
    if (route === 'requests')     renderRequests();

    const page = document.getElementById(pageId);
    if (page) page.classList.add('active');
}
window.addEventListener('hashchange', handleRouting);

// ============================================
// EVENT LISTENERS
// ============================================
function setupEventListeners() {
    document.getElementById('register-form').addEventListener('submit', handleRegister);
    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    document.getElementById('simulate-verify-btn').addEventListener('click', handleSimulateVerify);
}

// ============================================
// REGISTER
// ============================================
async function handleRegister(e) {
    e.preventDefault();
    const firstName = document.getElementById('reg-firstname').value.trim();
    const lastName  = document.getElementById('reg-lastname').value.trim();
    const email     = document.getElementById('reg-email').value.trim().toLowerCase();
    const password  = document.getElementById('reg-password').value;

    try {
        const res = await fetch(`${API_URL}/api/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: email, password, firstName, lastName })
        });

        const data = await res.json();

        if (res.ok) {
            sessionStorage.setItem('unverified_email', email);
            showToast('Account created! Please verify your email.', 'success');
            document.getElementById('register-form').reset();
            navigateTo('#/verify-email');
        } else {
            showToast(data.error || 'Registration failed', 'danger');
        }
    } catch (err) {
        showToast('Network error - is the backend running on port 4000?', 'danger');
    }
}

// ============================================
// VERIFY
// ============================================
function displayVerifyEmail() {
    const email = sessionStorage.getItem('unverified_email');
    if (email) document.getElementById('verify-email-display').textContent = email;
}

function handleSimulateVerify() {
    const email = sessionStorage.getItem('unverified_email');
    if (!email) { showToast('No email to verify', 'danger'); return; }

    sessionStorage.removeItem('unverified_email');
    showToast('Email verified!', 'success');
    setTimeout(() => {
        document.getElementById('login-success-msg').classList.remove('d-none');
        navigateTo('#/login');
    }, 500);
}

// ============================================
// LOGIN / LOGOUT
// ============================================
async function handleLogin(e) {
    e.preventDefault();
    const email    = document.getElementById('login-email').value.trim().toLowerCase();
    const password = document.getElementById('login-password').value;

    try {
        const response = await fetch(`${API_URL}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: email, password })
        });

        const data = await response.json();

        if (response.ok) {
            sessionStorage.setItem('authToken', data.token);
            setAuthState(true, data.user);
            showToast('Login successful!', 'success');
            document.getElementById('login-form').reset();
            navigateTo('#/profile');
        } else {
            showToast('Login failed: ' + (data.error || 'Invalid credentials'), 'danger');
        }
    } catch (err) {
        showToast('Network error - is the backend running?', 'danger');
    }
}

function handleLogout(e) {
    e.preventDefault();
    sessionStorage.removeItem('authToken');
    setAuthState(false);
    showToast('Logged out successfully', 'info');
    navigateTo('#/');
}

// ============================================
// PROFILE
// ============================================
function renderProfile() {
    if (!currentUser) return;
    const displayName = (currentUser.firstName && currentUser.lastName)
        ? `${currentUser.firstName} ${currentUser.lastName}`
        : (currentUser.email || 'User');
    const emailDisplay = currentUser.email || 'N/A';
    const roleDisplay  = currentUser.role || 'User';
    document.getElementById('profile-content').innerHTML = `
        <div class="profile-info">
            <h4>${displayName}</h4>
            <p><strong>Email:</strong> ${emailDisplay}</p>
            <p><strong>Role:</strong>
                <span class="badge bg-${roleDisplay === 'Admin' ? 'danger' : 'primary'}">${roleDisplay}</span>
            </p>
        </div>
        <button class="btn btn-primary" onclick="openEditProfile(); showModal('editProfileModal');">
            <i class="bi bi-pencil"></i> Edit Profile
        </button>
    `;
}

function openEditProfile() {
    document.getElementById('edit-profile-firstname').value = currentUser.firstName;
    document.getElementById('edit-profile-lastname').value  = currentUser.lastName;
}

async function saveProfileEdit() {
    const firstName = document.getElementById('edit-profile-firstname').value.trim();
    const lastName  = document.getElementById('edit-profile-lastname').value.trim();
    if (!firstName || !lastName) { showToast('Please fill all fields', 'warning'); return; }

    try {
        const res = await fetch(`${API_URL}/api/users/${currentUser.id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                ...getAuthHeader()
            },
            body: JSON.stringify({ firstName, lastName })
        });

        if (res.ok) {
            currentUser.firstName = firstName;
            currentUser.lastName = lastName;
            showToast('Profile updated successfully', 'success');
            hideModal('editProfileModal');
            renderProfile();
            setAuthState(true, currentUser);
        } else {
            showToast('Update failed', 'danger');
        }
    } catch (err) {
        showToast('Network error', 'danger');
    }
}

// ============================================
// EMPLOYEES
// ============================================
function renderEmployees() {
    const content = document.getElementById('employees-content');
    if (window.db.employees.length === 0) {
        content.innerHTML = `<div class="empty-state"><i class="bi bi-people"></i><p>No employees yet.</p></div>`;
        return;
    }
    let html = `
        <div class="table-responsive">
            <table class="table table-hover">
                <thead><tr>
                    <th>ID</th><th>Name</th><th>Position</th><th>Department</th><th>Hire Date</th><th>Actions</th>
                </tr></thead><tbody>`;
    window.db.employees.forEach(emp => {
        const user = emp.user;
        const dept = emp.department;
        html += `
            <tr>
                <td>${emp.employeeId}</td>
                <td>${user ? user.firstName + ' ' + user.lastName : 'N/A'}</td>
                <td>${emp.position}</td>
                <td>${dept ? dept.name : 'N/A'}</td>
                <td>${emp.hireDate || 'N/A'}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-sm btn-primary" onclick="editEmployee('${emp.id}')">
                            <i class="bi bi-pencil"></i> Edit
                        </button>
                        <button class="btn btn-sm btn-danger" onclick="deleteEmployee('${emp.id}')">
                            <i class="bi bi-trash"></i> Delete
                        </button>
                    </div>
                </td>
            </tr>`;
    });
    html += `</tbody></table></div>`;
    content.innerHTML = html;
}

function openEmployeeModal(id = null) {
    editingItemId = id || null;
    document.getElementById('employeeModalTitle').textContent = id ? 'Edit Employee' : 'Add Employee';
    document.getElementById('employee-id').value = '';
    document.getElementById('employee-email').value = '';
    document.getElementById('employee-position').value = '';
    document.getElementById('employee-hiredate').value = '';

    const deptSelect = document.getElementById('employee-department');
    deptSelect.innerHTML = '<option value="">Select Department</option>';
    window.db.departments.forEach(dept => {
        const opt = document.createElement('option');
        opt.value = dept.id; opt.textContent = dept.name;
        deptSelect.appendChild(opt);
    });
    deptSelect.value = '';

    if (id) {
        const emp = window.db.employees.find(e => e.id == id);
        if (emp) {
            document.getElementById('employee-id').value = emp.employeeId;
            document.getElementById('employee-email').value = emp.user?.email || '';
            document.getElementById('employee-position').value = emp.position;
            document.getElementById('employee-hiredate').value = emp.hireDate;
            if (emp.department) deptSelect.value = emp.department.id;
        }
    }
}

function editEmployee(id) { openEmployeeModal(id); showModal('employeeModal'); }

async function saveEmployee() {
    const employeeId = document.getElementById('employee-id').value.trim();
    const userEmail = document.getElementById('employee-email').value.trim().toLowerCase();
    const position = document.getElementById('employee-position').value.trim();
    const departmentId = document.getElementById('employee-department').value;
    const hireDate = document.getElementById('employee-hiredate').value;

    if (!employeeId || !userEmail || !position || !departmentId || !hireDate) {
        showToast('Please fill all fields', 'warning'); return;
    }

    const data = { employeeId, userEmail, position, departmentId: parseInt(departmentId), hireDate };

    try {
        let res;
        if (editingItemId) {
            res = await fetch(`${API_URL}/api/employees/${editingItemId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
                body: JSON.stringify(data)
            });
        } else {
            res = await fetch(`${API_URL}/api/employees`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
                body: JSON.stringify(data)
            });
        }

        if (res.ok) {
            showToast(editingItemId ? 'Employee updated' : 'Employee created', 'success');
            hideModal('employeeModal');
            await loadEmployees();
        } else {
            const err = await res.json();
            showToast(err.message || 'Operation failed', 'danger');
        }
    } catch (err) {
        showToast('Network error', 'danger');
    }
}

async function deleteEmployee(id) {
    if (confirm('Are you sure you want to delete this employee?')) {
        try {
            const res = await fetch(`${API_URL}/api/employees/${id}`, {
                method: 'DELETE',
                headers: getAuthHeader()
            });
            if (res.ok) {
                showToast('Employee deleted', 'info');
                await loadEmployees();
            } else {
                showToast('Delete failed', 'danger');
            }
        } catch (err) {
            showToast('Network error', 'danger');
        }
    }
}

// ============================================
// DEPARTMENTS
// ============================================
function renderDepartments() {
    const content = document.getElementById('departments-content');
    if (window.db.departments.length === 0) {
        content.innerHTML = `<div class="empty-state"><i class="bi bi-building"></i><p>No departments yet.</p></div>`;
        return;
    }
    let html = `<div class="table-responsive"><table class="table table-hover"><thead><tr><th>Name</th><th>Description</th><th>Actions</th></tr></thead><tbody>`;
    window.db.departments.forEach(dept => {
        html += `<tr><td><strong>${dept.name}</strong></td><td>${dept.description}</td><td>
            <div class="action-buttons">
                <button class="btn btn-sm btn-primary" onclick="editDepartment('${dept.id}')"><i class="bi bi-pencil"></i> Edit</button>
                <button class="btn btn-sm btn-danger" onclick="deleteDepartment('${dept.id}')"><i class="bi bi-trash"></i> Delete</button>
            </div>
        </td></tr>`;
    });
    html += `</tbody></table></div>`;
    content.innerHTML = html;
}

function openDepartmentModal(id = null) {
    editingItemId = id || null;
    document.getElementById('departmentModalTitle').textContent = id ? 'Edit Department' : 'Add Department';
    document.getElementById('department-name').value = '';
    document.getElementById('department-description').value = '';

    if (id) {
        const dept = window.db.departments.find(d => d.id == id);
        if (dept) {
            document.getElementById('department-name').value = dept.name;
            document.getElementById('department-description').value = dept.description;
        }
    }
}

function editDepartment(id) { openDepartmentModal(id); showModal('departmentModal'); }

async function saveDepartment() {
    const name = document.getElementById('department-name').value.trim();
    const description = document.getElementById('department-description').value.trim();

    if (!name || !description) { showToast('Please fill all fields', 'warning'); return; }

    try {
        let res;
        if (editingItemId) {
            res = await fetch(`${API_URL}/api/departments/${editingItemId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
                body: JSON.stringify({ name, description })
            });
        } else {
            res = await fetch(`${API_URL}/api/departments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
                body: JSON.stringify({ name, description })
            });
        }

        if (res.ok) {
            showToast(editingItemId ? 'Department updated' : 'Department created', 'success');
            hideModal('departmentModal');
            await loadDepartments();
        } else {
            const err = await res.json();
            showToast(err.message || 'Operation failed', 'danger');
        }
    } catch (err) {
        showToast('Network error', 'danger');
    }
}

async function deleteDepartment(id) {
    if (confirm('Are you sure you want to delete this department?')) {
        try {
            const res = await fetch(`${API_URL}/api/departments/${id}`, {
                method: 'DELETE',
                headers: getAuthHeader()
            });
            if (res.ok) {
                showToast('Department deleted', 'info');
                await loadDepartments();
            } else {
                const err = await res.json();
                showToast(err.message || 'Delete failed', 'danger');
            }
        } catch (err) {
            showToast('Network error', 'danger');
        }
    }
}

// ============================================
// ACCOUNTS
// ============================================
function renderAccounts() {
    const content = document.getElementById('accounts-content');
    if (window.db.accounts.length === 0) {
        content.innerHTML = `<div class="empty-state"><i class="bi bi-person-circle"></i><p>No accounts yet.</p></div>`;
        return;
    }
    let html = `<div class="table-responsive"><table class="table table-hover"><thead><tr>
        <th>Name</th><th>Email</th><th>Role</th><th>Verified</th><th>Actions</th>
    </tr></thead><tbody>`;
    window.db.accounts.forEach(acc => {
        const isSelf = currentUser && acc.id === currentUser.id;
        html += `<tr>
            <td><strong>${acc.firstName} ${acc.lastName}</strong></td>
            <td>${acc.email}</td>
            <td><span class="role-text">${acc.role}</span></td>
            <td>${acc.verified ? '<i class="bi bi-check-circle-fill text-success"></i>' : '<i class="bi bi-x-circle-fill text-danger"></i>'}</td>
            <td><div class="action-buttons">
                <button class="btn btn-sm btn-primary" onclick="editAccount('${acc.id}')"><i class="bi bi-pencil"></i> Edit</button>
                <button class="btn btn-sm btn-warning" onclick="resetPassword('${acc.id}')"><i class="bi bi-key"></i> Reset PW</button>
                <button class="btn btn-sm btn-danger" onclick="deleteAccount('${acc.id}')" ${isSelf ? 'disabled' : ''}><i class="bi bi-trash"></i> Delete</button>
            </div></td>
        </tr>`;
    });
    html += `</tbody></table></div>`;
    content.innerHTML = html;
}

function openAccountModal(id = null) {
    editingItemId = id || null;
    const title = document.getElementById('accountModalTitle');
    const passwordGroup = document.getElementById('account-password-group');
    const passwordInput = document.getElementById('account-password');

    document.getElementById('account-firstname').value = '';
    document.getElementById('account-lastname').value = '';
    document.getElementById('account-email').value = '';
    passwordInput.value = '';
    document.getElementById('account-verified').checked = false;
    document.getElementById('account-role').value = 'User';

    if (id) {
        title.textContent = 'Edit Account';
        const acc = window.db.accounts.find(a => a.id == id);
        if (acc) {
            document.getElementById('account-firstname').value = acc.firstName;
            document.getElementById('account-lastname').value = acc.lastName;
            document.getElementById('account-email').value = acc.email;
            document.getElementById('account-verified').checked = acc.verified === true;
            document.getElementById('account-role').value = acc.role;
        }
        passwordGroup.style.display = 'none';
        passwordInput.removeAttribute('required');
        passwordInput.disabled = true;
    } else {
        title.textContent = 'Add Account';
        passwordGroup.style.display = 'block';
        passwordInput.disabled = false;
        passwordInput.setAttribute('required', 'required');
        passwordInput.setAttribute('minlength', '6');
    }
}

function editAccount(id) { openAccountModal(id); showModal('accountModal'); }

async function saveAccount() {
    const firstName = document.getElementById('account-firstname').value.trim();
    const lastName = document.getElementById('account-lastname').value.trim();
    const email = document.getElementById('account-email').value.trim().toLowerCase();
    const password = document.getElementById('account-password').value;
    const role = document.getElementById('account-role').value;
    const verified = document.getElementById('account-verified').checked;

    if (!firstName || !lastName || !email || !role) {
        showToast('Please fill all required fields', 'warning'); return;
    }

    try {
        let res;
        if (editingItemId) {
            res = await fetch(`${API_URL}/api/users/${editingItemId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
                body: JSON.stringify({ firstName, lastName, email, role })
            });
        } else {
            if (!password || password.length < 6) {
                showToast('Password must be at least 6 characters', 'danger'); return;
            }
            res = await fetch(`${API_URL}/api/users`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
                body: JSON.stringify({ firstName, lastName, email, password, role, title: '' })
            });
        }

        if (res.ok) {
            showToast(editingItemId ? 'Account updated' : 'Account created', 'success');
            hideModal('accountModal');
            await loadAccounts();
        } else {
            const err = await res.json();
            showToast(err.message || 'Operation failed', 'danger');
        }
    } catch (err) {
        showToast('Network error', 'danger');
    }
}

async function resetPassword(id) {
    const newPassword = prompt('Enter new password (min 6 characters):');
    if (!newPassword || newPassword.length < 6) {
        showToast('Password must be at least 6 characters', 'warning');
        return;
    }
    try {
        const res = await fetch(`${API_URL}/api/users/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
            body: JSON.stringify({ password: newPassword })
        });
        if (res.ok) {
            showToast('Password reset successfully', 'success');
        } else {
            showToast('Reset failed', 'danger');
        }
    } catch (err) {
        showToast('Network error', 'danger');
    }
}

async function deleteAccount(id) {
    if (!currentUser) return;
    if (id == currentUser.id) { showToast('Cannot delete your own account', 'danger'); return; }
    if (confirm('Delete this account? This cannot be undone.')) {
        try {
            const res = await fetch(`${API_URL}/api/users/${id}`, {
                method: 'DELETE',
                headers: getAuthHeader()
            });
            if (res.ok) {
                showToast('Account deleted', 'info');
                await loadAccounts();
            } else {
                showToast('Delete failed', 'danger');
            }
        } catch (err) {
            showToast('Network error', 'danger');
        }
    }
}

// ============================================
// REQUESTS
// ============================================
function renderRequests() {
    const content = document.getElementById('requests-content');
    if (window.db.requests.length === 0) {
        content.innerHTML = `<div class="empty-state"><i class="bi bi-inbox"></i><p>You have no requests yet.</p>
            <button class="btn btn-primary" onclick="openRequestModal(); showModal('requestModal');">Create One</button></div>`;
        return;
    }

    let html = `<div class="table-responsive"><table class="table table-hover"><thead><tr><th>Date</th><th>Type</th><th>Items</th><th>Status</th></tr></thead><tbody>`;
    window.db.requests.forEach(req => {
        const cls = { 'Pending':'warning','Approved':'success','Rejected':'danger' }[req.status] || 'secondary';
        html += `<tr>
            <td>${new Date(req.date).toLocaleDateString()}</td>
            <td><strong>${req.type}</strong></td>
            <td>${req.items.map(i => `${i.name} (${i.quantity})`).join(', ')}</td>
            <td><span class="badge bg-${cls}">${req.status}</span></td>
        </tr>`;
    });
    html += `</tbody></table></div>`;
    content.innerHTML = html;
}

function openRequestModal() {
    document.getElementById('request-type').value = '';
    document.getElementById('request-items-container').innerHTML = '';
    addRequestItem();
}

function addRequestItem() {
    const container = document.getElementById('request-items-container');
    const itemId = 'item_' + Date.now();
    const div = document.createElement('div');
    div.className = 'request-item'; div.id = itemId;
    div.innerHTML = `
        <div class="row g-2">
            <div class="col-md-8"><input type="text" class="form-control" placeholder="Item name"></div>
            <div class="col-md-3"><input type="number" class="form-control" placeholder="Qty" value="1" min="1"></div>
            <div class="col-md-1"><button type="button" class="btn btn-danger btn-sm w-100" onclick="removeRequestItem('${itemId}')"><i class="bi bi-x"></i></button></div>
        </div>`;
    container.appendChild(div);
}

function removeRequestItem(itemId) {
    const item = document.getElementById(itemId);
    if (item) item.remove();
}

async function submitRequest() {
    const type = document.getElementById('request-type').value;
    if (!type) { showToast('Please select a request type', 'warning'); return; }

    const itemDivs = document.getElementById('request-items-container').querySelectorAll('.request-item');
    if (itemDivs.length === 0) { showToast('Please add at least one item', 'warning'); return; }

    const items = []; let valid = true;
    itemDivs.forEach(div => {
        const inputs = div.querySelectorAll('input');
        const name = inputs[0].value.trim();
        const qty = parseInt(inputs[1].value);
        if (!name || !qty || qty < 1) valid = false;
        else items.push({ name, quantity: qty });
    });
    if (!valid) { showToast('Please fill all item fields with valid values', 'warning'); return; }

    try {
        const res = await fetch(`${API_URL}/api/requests`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
            body: JSON.stringify({ type, items })
        });

        if (res.ok) {
            showToast('Request submitted successfully', 'success');
            hideModal('requestModal');
            await loadRequests();
        } else {
            showToast('Submission failed', 'danger');
        }
    } catch (err) {
        showToast('Network error', 'danger');
    }
}

// ============================================
// UTILITIES
// ============================================
function showModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function hideModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.display = 'none';
    document.body.style.overflow = '';
}

document.addEventListener('click', function(e) {
    if (e.target.classList.contains('cm-modal')) {
        hideModal(e.target.id);
        editingItemId = null;
    }
});

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    const body = document.getElementById('toast-body');
    body.textContent = message;
    toast.className = `toast bg-${type} text-white`;
    new bootstrap.Toast(toast, { delay: 3000 }).show();
}