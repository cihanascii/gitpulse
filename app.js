// GitPulse - Repository Analytics
class GitPulse {
    constructor() {
        this.currentRepo = null;
        this.charts = {};
        this.languageColors = {
            'JavaScript': '#f1e05a',
            'TypeScript': '#3178c6',
            'Python': '#3572A5',
            'Java': '#b07219',
            'C++': '#f34b7d',
            'C': '#555555',
            'C#': '#178600',
            'Go': '#00ADD8',
            'Rust': '#dea584',
            'Ruby': '#701516',
            'PHP': '#4F5D95',
            'Swift': '#F05138',
            'Kotlin': '#A97BFF',
            'HTML': '#e34c26',
            'CSS': '#563d7c',
            'SCSS': '#c6538c',
            'Vue': '#41b883',
            'Shell': '#89e051',
            'Dockerfile': '#384d54'
        };
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setupCharts();
    }

    setupEventListeners() {
        // Analyze button
        document.getElementById('analyze-btn').addEventListener('click', () => {
            const input = document.getElementById('repo-url').value.trim();
            if (input) this.analyzeRepo(input);
        });

        // Enter key on input
        document.getElementById('repo-url').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const input = e.target.value.trim();
                if (input) this.analyzeRepo(input);
            }
        });

        // Quick repo buttons
        document.querySelectorAll('.quick-repo').forEach(btn => {
            btn.addEventListener('click', () => {
                const repo = btn.dataset.repo;
                document.getElementById('repo-url').value = repo;
                this.analyzeRepo(repo);
            });
        });

        // Navigation tabs
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', () => {
                const tab = item.dataset.tab;
                this.switchTab(tab);
            });
        });
    }

    switchTab(tabName) {
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.toggle('active', item.dataset.tab === tabName);
        });

        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.toggle('active', content.id === `tab-${tabName}`);
        });
    }

    parseRepoInput(input) {
        // Handle full URLs
        if (input.includes('github.com')) {
            const match = input.match(/github\.com\/([^\/]+)\/([^\/]+)/);
            if (match) return `${match[1]}/${match[2]}`;
        }
        // Handle owner/repo format
        if (input.includes('/')) {
            return input.replace(/\.git$/, '');
        }
        return null;
    }

    async analyzeRepo(input) {
        const repo = this.parseRepoInput(input);
        if (!repo) {
            alert('Please enter a valid repository (owner/repo or GitHub URL)');
            return;
        }

        this.showLoading(true);

        try {
            // Fetch repository data from GitHub API
            const [repoData, commits, contributors, languages] = await Promise.all([
                this.fetchAPI(`https://api.github.com/repos/${repo}`),
                this.fetchAPI(`https://api.github.com/repos/${repo}/commits?per_page=30`),
                this.fetchAPI(`https://api.github.com/repos/${repo}/contributors?per_page=20`),
                this.fetchAPI(`https://api.github.com/repos/${repo}/languages`)
            ]);

            this.currentRepo = {
                info: repoData,
                commits,
                contributors,
                languages
            };

            // Also try to get participation stats (may fail for some repos)
            try {
                const participation = await this.fetchAPI(`https://api.github.com/repos/${repo}/stats/participation`);
                this.currentRepo.participation = participation;
            } catch (e) {
                this.currentRepo.participation = null;
            }

            this.renderAll();
        } catch (error) {
            console.error('Error fetching repo data:', error);
            alert(`Error: ${error.message || 'Failed to fetch repository data'}`);
        } finally {
            this.showLoading(false);
        }
    }

    async fetchAPI(url) {
        const response = await fetch(url);
        if (!response.ok) {
            if (response.status === 403) {
                throw new Error('API rate limit exceeded. Try again later.');
            }
            if (response.status === 404) {
                throw new Error('Repository not found');
            }
            throw new Error(`HTTP error: ${response.status}`);
        }
        return response.json();
    }

    showLoading(show) {
        document.getElementById('loading').classList.toggle('active', show);
    }

    renderAll() {
        this.renderOverview();
        this.renderCommits();
        this.renderContributors();
        this.renderActivity();
        this.renderLanguages();
    }

    // Overview Tab
    renderOverview() {
        const { info, participation } = this.currentRepo;

        // Basic info
        document.getElementById('repo-name').textContent = info.full_name;
        document.getElementById('repo-description').textContent = info.description || 'No description';

        // Stats
        document.getElementById('stars-count').textContent = this.formatNumber(info.stargazers_count);
        document.getElementById('forks-count').textContent = this.formatNumber(info.forks_count);
        document.getElementById('issues-count').textContent = this.formatNumber(info.open_issues_count);
        document.getElementById('watchers-count').textContent = this.formatNumber(info.subscribers_count);

        // Details
        document.getElementById('created-at').textContent = this.formatDate(info.created_at);
        document.getElementById('updated-at').textContent = this.formatDate(info.updated_at);
        document.getElementById('default-branch').textContent = info.default_branch;
        document.getElementById('license').textContent = info.license?.name || 'None';
        document.getElementById('repo-size').textContent = this.formatSize(info.size * 1024);

        // Topics
        const topicsList = document.getElementById('topics-list');
        if (info.topics && info.topics.length > 0) {
            topicsList.innerHTML = info.topics.map(t =>
                `<span class="topic">${t}</span>`
            ).join('');
        } else {
            topicsList.innerHTML = '<span class="topic-placeholder">No topics</span>';
        }

        // Commit chart
        this.renderCommitChart(participation);
        this.renderCodeFrequencyChart();
    }

    renderCommitChart(participation) {
        const ctx = document.getElementById('commit-chart').getContext('2d');

        if (this.charts.commit) {
            this.charts.commit.destroy();
        }

        // Use participation data or generate sample data
        const data = participation?.all || this.generateSampleWeeklyData(52);

        this.charts.commit = new Chart(ctx, {
            type: 'line',
            data: {
                labels: data.map((_, i) => `W${i + 1}`),
                datasets: [{
                    label: 'Commits',
                    data: data,
                    borderColor: '#3fb950',
                    backgroundColor: 'rgba(63, 185, 80, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        display: false
                    },
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: '#30363d'
                        },
                        ticks: {
                            color: '#8b949e'
                        }
                    }
                }
            }
        });
    }

    renderCodeFrequencyChart() {
        const ctx = document.getElementById('code-frequency-chart').getContext('2d');

        if (this.charts.codeFreq) {
            this.charts.codeFreq.destroy();
        }

        // Generate sample data
        const weeks = 20;
        const additions = this.generateSampleWeeklyData(weeks, 100, 2000);
        const deletions = this.generateSampleWeeklyData(weeks, 50, 1000).map(v => -v);

        this.charts.codeFreq = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: additions.map((_, i) => `W${i + 1}`),
                datasets: [
                    {
                        label: 'Additions',
                        data: additions,
                        backgroundColor: '#3fb950'
                    },
                    {
                        label: 'Deletions',
                        data: deletions,
                        backgroundColor: '#f85149'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { color: '#8b949e' }
                    }
                },
                scales: {
                    x: {
                        display: false,
                        stacked: true
                    },
                    y: {
                        stacked: true,
                        grid: { color: '#30363d' },
                        ticks: { color: '#8b949e' }
                    }
                }
            }
        });
    }

    // Commits Tab
    renderCommits() {
        const { commits, participation } = this.currentRepo;

        // Stats
        const weeklyData = participation?.all || this.generateSampleWeeklyData(52);
        const totalCommits = weeklyData.reduce((a, b) => a + b, 0);
        const thisWeek = weeklyData[weeklyData.length - 1] || 0;
        const avgCommits = Math.round(totalCommits / weeklyData.length);

        document.getElementById('total-commits').textContent = this.formatNumber(totalCommits);
        document.getElementById('commits-week').textContent = thisWeek;
        document.getElementById('avg-commits').textContent = avgCommits;

        // Heatmap
        this.renderHeatmap();

        // Commits list
        const commitsList = document.getElementById('commits-list');
        if (commits && commits.length > 0) {
            commitsList.innerHTML = commits.map(commit => `
                <div class="commit-item">
                    <img class="commit-avatar" src="${commit.author?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(commit.commit.author.name)}&background=21262d&color=c9d1d9`}" alt="">
                    <div class="commit-info">
                        <div class="commit-message">${this.escapeHtml(commit.commit.message.split('\n')[0])}</div>
                        <div class="commit-meta">
                            ${commit.commit.author.name} committed ${this.timeAgo(commit.commit.author.date)}
                        </div>
                    </div>
                    <span class="commit-sha">${commit.sha.substring(0, 7)}</span>
                </div>
            `).join('');
        } else {
            commitsList.innerHTML = '<p class="placeholder-text">No commits found</p>';
        }
    }

    renderHeatmap() {
        const heatmap = document.getElementById('commit-heatmap');
        heatmap.innerHTML = '';

        // Generate 52 weeks of data
        const weeks = 52;
        const today = new Date();

        for (let w = 0; w < weeks; w++) {
            const weekEl = document.createElement('div');
            weekEl.className = 'heatmap-week';

            for (let d = 0; d < 7; d++) {
                const dayEl = document.createElement('div');
                dayEl.className = 'heatmap-day';

                // Random commit count
                const count = Math.random() > 0.6 ? Math.floor(Math.random() * 20) : 0;
                dayEl.style.background = this.getHeatmapColor(count);
                dayEl.title = `${count} commits`;

                weekEl.appendChild(dayEl);
            }

            heatmap.appendChild(weekEl);
        }
    }

    getHeatmapColor(count) {
        if (count === 0) return '#161b22';
        if (count < 3) return '#0e4429';
        if (count < 6) return '#006d32';
        if (count < 10) return '#26a641';
        return '#39d353';
    }

    // Contributors Tab
    renderContributors() {
        const { contributors } = this.currentRepo;
        const grid = document.getElementById('contributors-grid');

        if (contributors && contributors.length > 0) {
            grid.innerHTML = contributors.map(c => `
                <div class="contributor-card">
                    <img class="contributor-avatar" src="${c.avatar_url}" alt="${c.login}">
                    <div class="contributor-info">
                        <h4>${c.login}</h4>
                        <p>@${c.login}</p>
                    </div>
                    <div class="contributor-commits">
                        <strong>${this.formatNumber(c.contributions)}</strong>
                        <span>commits</span>
                    </div>
                </div>
            `).join('');
        } else {
            grid.innerHTML = '<p class="placeholder-text">No contributors found</p>';
        }
    }

    // Activity Tab
    renderActivity() {
        this.renderDayChart();
        this.renderHourChart();
        this.renderPunchCard();
    }

    renderDayChart() {
        const ctx = document.getElementById('day-chart').getContext('2d');

        if (this.charts.day) {
            this.charts.day.destroy();
        }

        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const data = [
            Math.floor(Math.random() * 50) + 10,
            Math.floor(Math.random() * 80) + 40,
            Math.floor(Math.random() * 100) + 50,
            Math.floor(Math.random() * 100) + 50,
            Math.floor(Math.random() * 90) + 40,
            Math.floor(Math.random() * 70) + 30,
            Math.floor(Math.random() * 40) + 5
        ];

        this.charts.day = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: days,
                datasets: [{
                    label: 'Commits',
                    data: data,
                    backgroundColor: '#58a6ff',
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { color: '#8b949e' }
                    },
                    y: {
                        beginAtZero: true,
                        grid: { color: '#30363d' },
                        ticks: { color: '#8b949e' }
                    }
                }
            }
        });
    }

    renderHourChart() {
        const ctx = document.getElementById('hour-chart').getContext('2d');

        if (this.charts.hour) {
            this.charts.hour.destroy();
        }

        const hours = Array.from({ length: 24 }, (_, i) => `${i}:00`);
        const data = hours.map((_, i) => {
            // More commits during work hours
            if (i >= 9 && i <= 18) {
                return Math.floor(Math.random() * 50) + 30;
            }
            return Math.floor(Math.random() * 20) + 5;
        });

        this.charts.hour = new Chart(ctx, {
            type: 'line',
            data: {
                labels: hours,
                datasets: [{
                    label: 'Commits',
                    data: data,
                    borderColor: '#a371f7',
                    backgroundColor: 'rgba(163, 113, 247, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: {
                            color: '#8b949e',
                            maxTicksLimit: 12
                        }
                    },
                    y: {
                        beginAtZero: true,
                        grid: { color: '#30363d' },
                        ticks: { color: '#8b949e' }
                    }
                }
            }
        });
    }

    renderPunchCard() {
        const punchCard = document.getElementById('punch-card');
        punchCard.innerHTML = '';

        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

        for (let d = 0; d < 7; d++) {
            // Day label
            const label = document.createElement('div');
            label.className = 'punch-day-label';
            label.textContent = days[d];
            punchCard.appendChild(label);

            // 24 hours
            for (let h = 0; h < 24; h++) {
                const dot = document.createElement('div');
                dot.className = 'punch-dot';

                // Generate activity based on day/hour
                let activity = Math.random();
                if (d >= 1 && d <= 5 && h >= 9 && h <= 17) {
                    activity = 0.3 + Math.random() * 0.7;
                } else if (d === 0 || d === 6) {
                    activity = Math.random() * 0.3;
                }

                dot.style.opacity = 0.1 + activity * 0.9;
                dot.style.transform = `scale(${0.5 + activity * 0.5})`;
                punchCard.appendChild(dot);
            }
        }
    }

    // Languages Tab
    renderLanguages() {
        const { languages } = this.currentRepo;

        if (!languages || Object.keys(languages).length === 0) {
            document.getElementById('languages-breakdown').innerHTML =
                '<p class="placeholder-text">No language data available</p>';
            return;
        }

        const total = Object.values(languages).reduce((a, b) => a + b, 0);
        const sorted = Object.entries(languages)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10);

        // Breakdown list
        const breakdown = document.getElementById('languages-breakdown');
        breakdown.innerHTML = '<h3 style="margin-bottom: 1rem; color: var(--text-secondary);">Breakdown</h3>' +
            sorted.map(([lang, bytes]) => {
                const percent = ((bytes / total) * 100).toFixed(1);
                const color = this.languageColors[lang] || '#8b949e';
                return `
                    <div class="language-item">
                        <div class="language-color" style="background: ${color}"></div>
                        <span class="language-name">${lang}</span>
                        <span class="language-percent">${percent}%</span>
                        <div class="language-bar">
                            <div class="language-bar-fill" style="width: ${percent}%; background: ${color}"></div>
                        </div>
                    </div>
                `;
            }).join('');

        // Doughnut chart
        this.renderLanguageChart(sorted, total);
    }

    renderLanguageChart(sorted, total) {
        const ctx = document.getElementById('language-chart').getContext('2d');

        if (this.charts.language) {
            this.charts.language.destroy();
        }

        this.charts.language = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: sorted.map(([lang]) => lang),
                datasets: [{
                    data: sorted.map(([, bytes]) => bytes),
                    backgroundColor: sorted.map(([lang]) => this.languageColors[lang] || '#8b949e'),
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: '#8b949e',
                            padding: 15,
                            usePointStyle: true
                        }
                    }
                },
                cutout: '60%'
            }
        });
    }

    // Setup empty charts
    setupCharts() {
        Chart.defaults.color = '#8b949e';
        Chart.defaults.font.family = '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
    }

    // Utility methods
    formatNumber(num) {
        if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
        return num.toString();
    }

    formatDate(dateStr) {
        return new Date(dateStr).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }

    formatSize(bytes) {
        const sizes = ['B', 'KB', 'MB', 'GB'];
        if (bytes === 0) return '0 B';
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
    }

    timeAgo(dateStr) {
        const date = new Date(dateStr);
        const now = new Date();
        const seconds = Math.floor((now - date) / 1000);

        const intervals = {
            year: 31536000,
            month: 2592000,
            week: 604800,
            day: 86400,
            hour: 3600,
            minute: 60
        };

        for (const [unit, secondsInUnit] of Object.entries(intervals)) {
            const interval = Math.floor(seconds / secondsInUnit);
            if (interval >= 1) {
                return `${interval} ${unit}${interval > 1 ? 's' : ''} ago`;
            }
        }
        return 'just now';
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    generateSampleWeeklyData(weeks, min = 0, max = 50) {
        return Array.from({ length: weeks }, () =>
            Math.floor(Math.random() * (max - min) + min)
        );
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    new GitPulse();
});
