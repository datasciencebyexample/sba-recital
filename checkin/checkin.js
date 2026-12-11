const CHECKIN_ENDPOINT = 'https://api.sbadcshow.com/sba/checkin/2026-winter';

const ATTENDANCE_ACTIONS = [
    { field: 'check_in', label: 'Check In', style: '' },
    { field: 'check_out', label: 'Check Out', style: 'secondary' },
    { field: 'absent', label: 'Absent', style: 'absent' }
];

const ATTENDANCE_FILTERS = {
    absent: { countSuffix: ' absent', emptyMessage: 'No performers are marked absent.' },
    check_out: { countSuffix: ' checked out', emptyMessage: 'No performers have checked out.' }
};

class CheckinPage {
    constructor() {
        this.actors = null;
        this.isLoading = false;
        this.activeRequests = new Set();
        this.listEl = document.getElementById('checkinList');
        this.messageEl = document.getElementById('checkinStatusMessage');
        this.countEl = document.getElementById('checkinCount');
        this.searchInput = document.getElementById('checkinSearch');
        this.filterSelect = document.getElementById('checkinFilter');
        this.refreshBtn = document.getElementById('refreshCheckin');

        this.searchInput.addEventListener('input', () => this.renderList());
        this.filterSelect.addEventListener('change', () => {
            if (ATTENDANCE_FILTERS[this.filterSelect.value]) {
                this.searchInput.value = '';
                this.fetchStatus();
            }
            this.renderList();
        });
        this.refreshBtn.addEventListener('click', () => this.fetchStatus());
        this.fetchStatus();
    }

    async fetchStatus() {
        if (this.isLoading || this.activeRequests.size > 0) {
            return;
        }

        this.isLoading = true;
        this.refreshBtn.disabled = true;
        this.setAlert('Loading Sunday check-in…', 'info');

        try {
            const response = await fetch(CHECKIN_ENDPOINT, { cache: 'no-store' });
            if (!response.ok) {
                throw new Error(`Unable to load performers (status ${response.status})`);
            }

            const actors = await response.json();
            if (!Array.isArray(actors)) {
                throw new Error('Unexpected response format from check-in API');
            }

            this.actors = actors;
            this.setAlert('');
        } catch (error) {
            console.error('Failed to fetch check-in status', error);
            this.setAlert('Could not load the check-in list. Try Refresh.', 'error');
        } finally {
            this.isLoading = false;
            this.refreshBtn.disabled = false;
            this.renderList();
        }
    }

    renderList() {
        if (!this.actors) {
            if (!this.isLoading) {
                this.showEmpty('Check-in list unavailable.');
            }
            return;
        }

        const query = this.searchInput.value.trim().toLowerCase();
        const field = this.filterSelect.value;
        const status = ATTENDANCE_FILTERS[field];
        const visibleActors = this.actors.filter((actor) =>
            (!status || actor[field]) && actor.name.toLowerCase().includes(query)
        );

        const count = visibleActors.length;
        this.countEl.textContent = count
            ? `${count} performer${count === 1 ? '' : 's'}${status?.countSuffix ?? ''}`
            : '';
        if (count === 0) {
            this.showEmpty(query ? 'No performers match your search.'
                : status?.emptyMessage ?? 'No performers available.');
            return;
        }

        this.listEl.replaceChildren(...visibleActors.map((actor) => this.createActorCard(actor)));
    }

    showEmpty(message) {
        const empty = document.createElement('div');
        empty.className = 'checkin-empty';
        empty.textContent = message;
        this.listEl.replaceChildren(empty);
    }

    createActorCard(actor) {
        const card = document.createElement('article');
        card.className = 'checkin-card';
        card.dataset.name = actor.name;

        const heading = document.createElement('h2');
        heading.className = 'checkin-name';
        heading.textContent = actor.name;

        const actions = document.createElement('div');
        actions.className = 'checkin-actions';
        actions.setAttribute('role', 'group');
        actions.setAttribute('aria-label', `Attendance for ${actor.name}`);
        actions.append(...ATTENDANCE_ACTIONS.map((action) => this.createActionButton(actor, action)));
        card.append(heading, actions);
        return card;
    }

    createActionButton(actor, action) {
        const checked = actor[action.field];
        const button = document.createElement('button');
        button.type = 'button';
        button.className = ['checkin-btn', action.style, checked ? 'active' : ''].filter(Boolean).join(' ');
        button.setAttribute('aria-pressed', String(checked));
        button.disabled = this.activeRequests.has(actor.name);
        button.dataset.field = action.field;
        button.innerHTML = `
            <span class="checkin-checkbox ${checked ? 'checked' : ''}" aria-hidden="true">
                <span class="checkin-checkmark">&#10003;</span>
            </span>
            <span class="checkin-btn-label">${action.label}</span>
        `;
        button.addEventListener('click', () => this.handleAction(actor, action.field, button));
        return button;
    }

    async handleAction(actor, field, button) {
        if (this.isLoading || this.activeRequests.has(actor.name)) {
            return;
        }

        this.activeRequests.add(actor.name);
        this.refreshBtn.disabled = true;
        const hadFocus = document.activeElement === button;
        const actions = button.parentElement;
        for (const control of actions.children) {
            control.disabled = true;
        }
        actions.setAttribute('aria-busy', 'true');

        try {
            const response = await fetch(CHECKIN_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: actor.name, field, value: !actor[field] })
            });
            if (!response.ok) {
                throw new Error(`Update failed with status ${response.status}`);
            }

            const updatedActor = await response.json();
            this.actors = this.actors.map((entry) => entry.name === actor.name ? updatedActor : entry);
            this.setAlert(`Attendance saved for ${actor.name}.`, 'success');
        } catch (error) {
            console.error('Unable to update performer status', error);
            this.setAlert('Attendance could not be saved. Try again.', 'error');
        } finally {
            this.activeRequests.delete(actor.name);
            this.refreshBtn.disabled = this.activeRequests.size > 0;
            const restoreFocus = hadFocus && [button, document.body].includes(document.activeElement);
            this.renderList();
            if (restoreFocus) {
                const card = [...this.listEl.children].find((entry) => entry.dataset.name === actor.name);
                const control = card?.querySelector(`[data-field="${field}"]`) || this.filterSelect;
                control.focus();
            }
        }
    }

    setAlert(message, type = '') {
        this.messageEl.textContent = message;
        this.messageEl.className = type ? `checkin-alert ${type}` : 'checkin-alert';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new CheckinPage();
});
