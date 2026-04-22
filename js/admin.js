const loginScreen = document.getElementById('login-screen');
const dashboard = document.getElementById('dashboard');
const loginForm = document.getElementById('login-form');
const logoutButton = document.getElementById('logout-btn');
const projectForm = document.getElementById('project-form');
const editForm = document.getElementById('edit-form');
const editModal = document.getElementById('edit-modal');
const projectsList = document.getElementById('projects-list');
const messagesList = document.getElementById('messages-list');

const state = {
  projects: []
};

const listToMultiline = (items) => {
  if (!Array.isArray(items) || !items.length) {
    return '';
  }

  return items.join('\n');
};

const toolsToInput = (items) => {
  if (!Array.isArray(items) || !items.length) {
    return '';
  }

  return items.join(', ');
};

const setDashboardVisibility = (isVisible) => {
  loginScreen.style.display = isVisible ? 'none' : 'flex';
  dashboard.style.display = isVisible ? 'block' : 'none';

  if (!isVisible) {
    loginForm.reset();
  }
};

const truncateText = (value, maxLength) => {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength - 1)}...`;
};

const setButtonLoading = (button, isLoading, loadingLabel) => {
  if (!button.dataset.defaultLabel) {
    button.dataset.defaultLabel = button.innerHTML;
  }

  button.disabled = isLoading;
  button.innerHTML = isLoading ? loadingLabel : button.dataset.defaultLabel;
};

const parseResponse = async (response) => {
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return response.json();
  }

  return response.text();
};

const apiRequest = async (url, options = {}) => {
  const requestOptions = {
    credentials: 'same-origin',
    ...options
  };

  if (requestOptions.body && !requestOptions.headers) {
    requestOptions.headers = {
      'Content-Type': 'application/json'
    };
  }

  const response = await fetch(url, requestOptions);
  const payload = await parseResponse(response);

  if (!response.ok) {
    if (response.status === 401 && url !== '/api/admin/login') {
      setDashboardVisibility(false);
    }

    const message = typeof payload === 'object'
      ? payload.error || payload.message || 'Request failed'
      : 'Request failed';
    throw new Error(message);
  }

  return payload;
};

const createIcon = (className) => {
  const icon = document.createElement('i');
  icon.className = className;
  return icon;
};

const renderEmptyState = (container, iconClass, message) => {
  container.textContent = '';

  const wrapper = document.createElement('div');
  wrapper.className = 'loading';

  const icon = createIcon(iconClass);
  const text = document.createElement('p');
  text.textContent = message;

  wrapper.append(icon, text);
  container.appendChild(wrapper);
};

const showNotification = (message, type) => {
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;

  const icon = createIcon(
    type === 'success'
      ? 'fas fa-check-circle'
      : type === 'error'
        ? 'fas fa-exclamation-circle'
        : 'fas fa-info-circle'
  );
  const text = document.createElement('span');
  text.textContent = message;

  notification.append(icon, text);
  document.body.appendChild(notification);

  setTimeout(() => {
    notification.remove();
  }, 4000);
};

const renderProjects = (projects) => {
  projectsList.textContent = '';

  if (!projects.length) {
    renderEmptyState(projectsList, 'fas fa-folder-open', 'No projects yet. Add your first project!');
    return;
  }

  projects.forEach((project) => {
    const card = document.createElement('div');
    card.className = 'project-card';

    const category = document.createElement('span');
    category.className = 'category';
    category.textContent = project.category;

    const title = document.createElement('h4');
    title.textContent = project.title;

  const description = document.createElement('p');
  description.textContent = truncateText(project.description, 100);

  const meta = document.createElement('p');
  meta.style.color = 'var(--text)';
  meta.style.fontSize = '0.85rem';
  meta.style.marginTop = '-0.35rem';
  meta.style.marginBottom = '1rem';
  meta.textContent = project.timeline || 'Case study ready';

  const actions = document.createElement('div');
  actions.className = 'project-actions';

    const editButton = document.createElement('button');
    editButton.className = 'edit-btn';
    editButton.type = 'button';
    editButton.append(createIcon('fas fa-edit'), document.createTextNode(' Edit'));
    editButton.addEventListener('click', () => openEditModal(project.id));

    const deleteButton = document.createElement('button');
    deleteButton.className = 'delete-btn';
    deleteButton.type = 'button';
    deleteButton.append(createIcon('fas fa-trash'), document.createTextNode(' Delete'));
    deleteButton.addEventListener('click', () => deleteProject(project.id));

  actions.append(editButton, deleteButton);
  card.append(category, title, description, meta, actions);
  projectsList.appendChild(card);
  });
};

const renderMessages = (messages) => {
  messagesList.textContent = '';

  if (!messages.length) {
    renderEmptyState(messagesList, 'fas fa-envelope-open', 'No messages yet!');
    return;
  }

  messages.forEach((messageItem) => {
    const card = document.createElement('div');
    card.className = 'message-card';

    const header = document.createElement('div');
    header.className = 'message-card-header';

    const name = document.createElement('h4');
    name.append(createIcon('fas fa-user-circle'), document.createTextNode(` ${messageItem.name}`));

    const email = document.createElement('div');
    email.className = 'email';
    email.append(createIcon('fas fa-envelope'), document.createTextNode(` ${messageItem.email}`));

    const service = document.createElement('div');
    service.className = 'date';
    service.append(createIcon('fas fa-briefcase'), document.createTextNode(` ${messageItem.service}`));

    const body = document.createElement('p');
    body.textContent = messageItem.message;

    const date = document.createElement('div');
    date.className = 'date';
    const formattedDate = new Date(messageItem.createdAt).toLocaleString();
    date.append(createIcon('far fa-clock'), document.createTextNode(` ${formattedDate}`));

    header.appendChild(name);
    card.append(header, email, service, body, date);
    messagesList.appendChild(card);
  });
};

const loadProjects = async () => {
  const projects = await apiRequest('/api/projects');
  state.projects = projects;
  renderProjects(projects);
};

const loadMessages = async () => {
  const messages = await apiRequest('/api/messages');
  renderMessages(messages);
};

const loadStats = async () => {
  const stats = await apiRequest('/api/stats');
  document.getElementById('total-projects').textContent = stats.totalProjects;
  document.getElementById('total-messages').textContent = stats.totalMessages;
  document.getElementById('video-count').textContent = stats.videoCount;
  document.getElementById('fullstack-count').textContent = stats.fullstackCount;
};

const loadAll = async () => {
  await Promise.all([loadProjects(), loadMessages(), loadStats()]);
};

const openEditModal = (projectId) => {
  const project = state.projects.find((item) => item.id === projectId);
  if (!project) {
    showNotification('Project not found', 'error');
    return;
  }

  document.getElementById('edit-id').value = project.id;
  document.getElementById('edit-title').value = project.title;
  document.getElementById('edit-category').value = project.category;
  document.getElementById('edit-description').value = project.description;
  document.getElementById('edit-image').value = project.image || '';
  document.getElementById('edit-link').value = project.link || '';
  document.getElementById('edit-timeline').value = project.timeline || '';
  document.getElementById('edit-tools').value = toolsToInput(project.tools);
  document.getElementById('edit-highlights').value = listToMultiline(project.highlights);
  document.getElementById('edit-outcome').value = project.outcome || '';
  editModal.classList.add('active');
};

const deleteProject = async (projectId) => {
  if (!confirm('Are you sure you want to delete this project?')) {
    return;
  }

  try {
    await apiRequest(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: 'DELETE'
    });
    await Promise.all([loadProjects(), loadStats()]);
    showNotification('Project deleted successfully!', 'success');
  } catch (error) {
    showNotification(error.message, 'error');
  }
};

window.closeModal = () => {
  editModal.classList.remove('active');
};

editModal.addEventListener('click', (event) => {
  if (event.target === editModal) {
    window.closeModal();
  }
});

document.querySelectorAll('.nav-item').forEach((item) => {
  item.addEventListener('click', () => {
    if (item.dataset.tab === 'home') {
      return;
    }

    document.querySelectorAll('.nav-item').forEach((navItem) => {
      navItem.classList.remove('active');
    });

    item.classList.add('active');
    document.querySelectorAll('.tab-content').forEach((tab) => {
      tab.style.display = 'none';
    });

    document.getElementById(`${item.dataset.tab}-tab`).style.display = 'block';
  });
});

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const submitButton = loginForm.querySelector('button[type="submit"]');
  setButtonLoading(submitButton, true, '<i class="fas fa-spinner fa-spin"></i> Signing In...');

  try {
    await apiRequest('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({
        email: document.getElementById('email').value,
        password: document.getElementById('password').value
      })
    });

    setDashboardVisibility(true);
    await loadAll();
    showNotification('Login successful! Welcome back.', 'success');
  } catch (error) {
    showNotification(error.message, 'error');
  } finally {
    setButtonLoading(submitButton, false);
  }
});

logoutButton.addEventListener('click', async () => {
  try {
    await apiRequest('/api/admin/logout', {
      method: 'POST'
    });
  } catch (error) {
    console.warn(error.message);
  } finally {
    setDashboardVisibility(false);
    showNotification('Logged out successfully!', 'success');
  }
});

projectForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const submitButton = projectForm.querySelector('button[type="submit"]');
  setButtonLoading(submitButton, true, '<i class="fas fa-spinner fa-spin"></i> Saving...');

  try {
    await apiRequest('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        title: document.getElementById('project-title').value,
        category: document.getElementById('project-category').value,
        description: document.getElementById('project-description').value,
        image: document.getElementById('project-image').value,
        link: document.getElementById('project-link').value,
        timeline: document.getElementById('project-timeline').value,
        tools: document.getElementById('project-tools').value,
        highlights: document.getElementById('project-highlights').value,
        outcome: document.getElementById('project-outcome').value
      })
    });

    projectForm.reset();
    await Promise.all([loadProjects(), loadStats()]);
    showNotification('Project added successfully!', 'success');
  } catch (error) {
    showNotification(error.message, 'error');
  } finally {
    setButtonLoading(submitButton, false);
  }
});

editForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const projectId = document.getElementById('edit-id').value;
  const submitButton = editForm.querySelector('button[type="submit"]');
  setButtonLoading(submitButton, true, '<i class="fas fa-spinner fa-spin"></i> Updating...');

  try {
    await apiRequest(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: 'PUT',
      body: JSON.stringify({
        title: document.getElementById('edit-title').value,
        category: document.getElementById('edit-category').value,
        description: document.getElementById('edit-description').value,
        image: document.getElementById('edit-image').value,
        link: document.getElementById('edit-link').value,
        timeline: document.getElementById('edit-timeline').value,
        tools: document.getElementById('edit-tools').value,
        highlights: document.getElementById('edit-highlights').value,
        outcome: document.getElementById('edit-outcome').value
      })
    });

    window.closeModal();
    await Promise.all([loadProjects(), loadStats()]);
    showNotification('Project updated successfully!', 'success');
  } catch (error) {
    showNotification(error.message, 'error');
  } finally {
    setButtonLoading(submitButton, false);
  }
});

const initializeAdmin = async () => {
  dashboard.style.display = 'none';

  try {
    await apiRequest('/api/admin/verify');
    setDashboardVisibility(true);
    await loadAll();
  } catch (error) {
    setDashboardVisibility(false);
  }
};

initializeAdmin();
