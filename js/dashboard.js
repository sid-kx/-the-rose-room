
'use strict';

(() => {
    const client = window.roseSupabase;

    const { esc, money, monthCells } = Rose;

    const $ = s => document.querySelector(s);
    const editor = $('#order-editor');
    const form = $('#editor-form');
    const field = n => form.elements.namedItem(n);
    const picker = $('#month-picker');

    let data = {
        orders: [],
        submissions: []
    };

    let activeRequest = null;
    let deleteTask = null;
    let saving = false;
    let deleting = false;
    let refreshing = false;
    let dirty = false;
    let autosaveTimer = null;

    const saveButton = form.querySelector('[type="submit"]');

    picker.value = Rose.today().slice(0, 7);

    const weekdays = [
        'Sun', 'Mon', 'Tue', 'Wed',
        'Thu', 'Fri', 'Sat'
    ];

    const statuses = {
        pending: 'Pending',
        confirmed: 'Confirmed',
        in_progress: 'In progress',
        ready: 'Ready',
        completed: 'Completed',
        cancelled: 'Cancelled'
    };

    const monthName = m =>
        new Date(m + '-01T12:00:00')
            .toLocaleDateString('en-CA', {
                month: 'long',
                year: 'numeric'
            });

    const dateName = d =>
        new Date(d + 'T12:00:00')
            .toLocaleDateString('en-CA', {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
            });

    const ordered = arr =>
        [...arr].sort((a, b) =>
            a.date.localeCompare(b.date) ||
            (a.time || '').localeCompare(b.time || '')
        );

    const monthOrders = () =>
        ordered(
            data.orders.filter(o =>
                o.date.startsWith(picker.value)
            )
        );

    function dashboardStatus(message) {
        $('#dashboard-status').textContent = message;
    }

    function editorStatus(message) {
        $('#editor-status').textContent = message;
    }

    function statusToDatabase(status) {
        return status.toLowerCase().replace(/\s+/g, '_');
    }

    function fulfillmentLabel(value) {
        return value === 'delivery' ? 'Delivery' : 'Pickup';
    }

    // =========================================
    // DATABASE FIELD MAPPING
    // =========================================

    function mapOrder(row) {
        return {
            id: row.id,
            submissionId: row.submission_id || '',
            customer: row.customer_name,
            email: row.email || '',
            phone: row.phone || '',
            instagram: row.instagram || '',
            date: row.order_date,
            time: (row.order_time || '').slice(0, 5),
            price: Number(row.total_price),
            fulfillment: fulfillmentLabel(
                row.fulfillment_method
            ),
            status: statuses[row.status] || 'Confirmed',
            occasion: row.bouquet_description || '',
            notes: row.owner_notes || '',
            deliveryArea: row.delivery_area || '',
            bouquetDetails: row.bouquet_details || {},
            amountPaid: Number(row.amount_paid || 0),
            createdAt: row.created_at,
            updatedAt: row.updated_at
        };
    }

    function mapSubmission(row) {
        return {
            id: row.id,
            customer: row.customer_name,
            email: row.email || '',
            phone: row.phone || '',
            instagram: row.instagram || '',
            date: row.requested_date,
            time: (row.requested_time || '').slice(0, 5),
            roses: row.roses,
            primary: row.primary_colour,
            secondary: row.secondary_colour || '',
            crowns: row.crowns,
            butterflies: row.butterflies,
            dahlia: row.dahlia,
            plumeria: row.plumeria,
            glitter: row.glitter,
            gems: row.gems,
            writing: row.writing,
            message: row.message || '',
            wrapping: row.wrapping || '',
            occasion: row.occasion || '',
            notes: row.notes || '',
            fulfillment: fulfillmentLabel(
                row.fulfillment_method
            ),
            area: row.delivery_area || '',
            estimate: row.estimated_price === null
                ? null
                : Number(row.estimated_price),
            quoteRequired: row.quote_required,
            status: row.status,
            ownerNotes: row.owner_notes || '',
            createdAt: row.created_at
        };
    }

    // =========================================
    // LOAD LIVE DATABASE DATA
    // =========================================

    async function readTable(table, sortColumn) {
        const rows = [];
        const pageSize = 500;

        for (let start = 0; ; start += pageSize) {
            const result = await client
                .from(table)
                .select('*')
                .order(sortColumn, { ascending: true })
                .order('id', { ascending: true })
                .range(start, start + pageSize - 1);

            if (result.error) throw result.error;

            rows.push(...result.data);

            if (result.data.length < pageSize) break;
        }

        return rows;
    }

    async function refresh(showLoading = false) {
        if (refreshing || saving || deleting) return;

        refreshing = true;

        if (showLoading) {
            dashboardStatus('Loading live orders…');
        }

        try {
            const [orders, submissions] = await Promise.all([
                readTable('orders', 'order_date'),
                readTable('submissions', 'created_at')
            ]);

            data = {
                orders: orders.map(mapOrder),
                submissions: submissions.map(mapSubmission)
            };

            render();

            dashboardStatus(
                'Connected · Last synced ' +
                new Date().toLocaleTimeString('en-CA', {
                    hour: 'numeric',
                    minute: '2-digit',
                    timeZone: 'America/Toronto'
                })
            );

        } catch (error) {
            console.error('Dashboard refresh failed:', error);

            dashboardStatus(
                'Unable to refresh. Please try again.'
            );

        } finally {
            refreshing = false;
        }
    }

    // =========================================
    // CALENDAR RENDERING
    // =========================================

    function calendarHTML(orders, print = false) {
        const headers = weekdays.map(x =>
            `<div class="weekday">${x}</div>`
        ).join('');

        const days = monthCells(picker.value).map(date => {
            if (!date) {
                return '<div class="day blank"></div>';
            }

            const entries = ordered(
                orders.filter(o => o.date === date)
            );

            const dayNumber = print
                ? `<span>${+date.slice(-2)}</span>`
                : `<button class="day-number"
                           data-date="${date}"
                           aria-label="Add order on ${date}">
                       ${+date.slice(-2)}
                   </button>`;

            const events = entries.map(o => {
                if (print) {
                    return `
                        <div class="print-event">
                            <strong>
                                ${esc(o.time)} ${esc(o.customer)}
                            </strong>
                            <br>
                            ${money(o.price)} · ${esc(o.fulfillment)}
                            <br>
                            ${esc(o.status)}
                        </div>
                    `;
                }

                return `
                    <button
                        class="calendar-event ${
                            o.status === 'Cancelled'
                                ? 'cancelled'
                                : ''
                        }"
                        data-edit="${esc(o.id)}"
                    >
                        ${esc(o.time)} ${esc(o.customer)}
                        <small>
                            ${money(o.price)} · ${esc(o.status)}
                        </small>
                    </button>
                `;
            }).join('');

            return `
                <div class="day ${
                    date === Rose.today() ? 'today' : ''
                }">
                    ${dayNumber}
                    ${events}
                </div>
            `;
        }).join('');

        return headers + days;
    }

    function render() {
        const orders = monthOrders();

        const validOrders = orders.filter(
            o => o.status !== 'Cancelled'
        );

        const pending = data.submissions.filter(
            s => !data.orders.some(
                o => o.submissionId === s.id
            )
        ).length;

        $('#stat-orders').textContent = validOrders.length;

        $('#stat-value').textContent = money(
            validOrders.reduce(
                (sum, o) => sum + o.price,
                0
            )
        );

        $('#stat-submissions').textContent = pending;
        $('#submission-count').textContent = pending;

        $('#calendar').innerHTML = calendarHTML(orders);

        $('#month-title').textContent = monthName(
            picker.value
        );

        $('#month-order-list').innerHTML = orders.length
            ? orders.map(o => `
                <article class="order-row">
                    <div>
                        <h3>${esc(o.customer)}</h3>
                        <p>
                            ${dateName(o.date)}
                            ${esc(o.time)}
                            · ${esc(o.occasion || 'Custom bouquet')}
                            · ${esc(o.fulfillment)}
                        </p>
                    </div>

                    <div class="actions">
                        <span class="badge">
                            ${esc(o.status)}
                        </span>

                        <strong>${money(o.price)}</strong>

                        <button class="text-link"
                                data-edit="${esc(o.id)}">
                            View / edit →
                        </button>
                    </div>
                </article>
            `).join('')
            : `
                <div class="empty">
                    A little room for something beautiful.
                    <br>
                    No orders scheduled for this month.
                    Choose a date or select Add order.
                </div>
            `;

        renderSubmissions();
    }

    // =========================================
    // LIVE CUSTOMER SUBMISSIONS
    // =========================================

    function renderSubmissions() {
        const query = $('#submission-search')
            .value.toLowerCase().trim();

        const requests = [...data.submissions]
            .reverse()
            .filter(s =>
                [
                    s.customer,
                    s.phone,
                    s.email,
                    s.occasion,
                    s.instagram
                ].join(' ').toLowerCase().includes(query)
            );

        $('#submission-list').innerHTML = requests.length
            ? requests.map(s => {
                const scheduled = data.orders.some(
                    o => o.submissionId === s.id
                );

                return `
                    <article class="request-row">
                        <div>
                            <p class="eyebrow">
                                ${esc(
                                    s.id.slice(0, 8).toUpperCase()
                                )}
                                · ${esc(s.fulfillment)}
                            </p>

                            <h3>${esc(s.customer)}</h3>

                            <p>
                                ${dateName(s.date)}
                                · ${s.roses} roses
                                · ${esc(s.primary)}
                                · ${esc(s.occasion)}
                            </p>
                        </div>

                        <div class="actions">
                            <span class="badge">
                                ${scheduled
                                    ? 'On calendar'
                                    : 'New request'}
                            </span>

                            <strong>
                                ${s.estimate === null
                                    ? 'Quote needed'
                                    : money(s.estimate)}
                            </strong>

                            <button
                                class="text-link"
                                data-request="${esc(s.id)}"
                            >
                                View request →
                            </button>
                        </div>
                    </article>
                `;
            }).join('')
            : `
                <div class="empty">
                    ${query
                        ? 'No matching requests.'
                        : 'No customer submissions yet.'}
                </div>
            `;
    }

    function details(rows) {
        return `
            <dl class="details">
                ${rows.map(([key, value]) => `
                    <div>
                        <dt>${esc(key)}</dt>
                        <dd>${esc(value ?? '—')}</dd>
                    </div>
                `).join('')}
            </dl>
        `;
    }

    function viewRequest(id) {
        activeRequest = data.submissions.find(
            s => s.id === id
        );

        if (!activeRequest) return;

        const s = activeRequest;

        const scheduled = data.orders.find(
            o => o.submissionId === s.id
        );

        $('#submission-title').textContent = s.customer;

        $('#submission-detail-content').innerHTML = details([
            ['Reference', s.id.slice(0, 8).toUpperCase()],
            ['Date needed', dateName(s.date)],
            ['Time', s.time || 'Not specified'],
            ['Occasion', s.occasion],
            ['Phone', s.phone],
            ['Email', s.email],
            ['Instagram', s.instagram],
            ['Fulfillment', s.fulfillment],
            ['Delivery area', s.area],
            ['Design', Rose.describe(s)],
            ['Customer notes', s.notes],
            [
                'Estimated price',
                s.estimate === null
                    ? 'Custom quote required'
                    : money(s.estimate)
            ],
            [
                'Received',
                new Date(s.createdAt).toLocaleString(
                    'en-CA',
                    { timeZone: 'America/Toronto' }
                )
            ],
            [
                'Calendar',
                scheduled
                    ? 'Already scheduled'
                    : 'Not yet scheduled'
            ]
        ]);

        $('#schedule-submission').disabled = !!scheduled;

        $('#schedule-submission').textContent = scheduled
            ? 'Already on calendar'
            : 'Add to calendar →';

        $('#submission-detail').showModal();
    }

    // =========================================
    // ORDER EDITOR
    // =========================================

    function editOrder(id, date) {
        clearTimeout(autosaveTimer);

        form.reset();

        dirty = false;

        editorStatus('');

        field('id').value = '';
        field('submissionId').value = '';
        field('date').value = date || Rose.today();
        field('price').value = '';

        $('#delete-order').hidden = true;

        $('#editor-title').textContent = 'Add an order';

        if (id) {
            const o = data.orders.find(x => x.id === id);

            if (!o) return;

            for (const [key, value] of Object.entries(o)) {
                const input = field(key);

                if (input) input.value = value ?? '';
            }

            $('#delete-order').hidden = false;

            $('#editor-title').textContent = 'Edit order';

            editorStatus(
                'Changes to this order are saved automatically.'
            );
        }

        editor.showModal();
    }

    function collectOrder() {
        const o = Object.fromEntries(new FormData(form));

        o.customer = (o.customer || '').trim();

        if (
            !o.customer ||
            !Rose.dateValid(o.date) ||
            String(o.price).trim() === ''
        ) {
            throw new Error(
                'Enter the customer name, date and price.'
            );
        }

        o.price = Number(o.price);

        if (
            !Number.isFinite(o.price) ||
            o.price < 0 ||
            o.price > 999999
        ) {
            throw new Error('Enter a valid order price.');
        }

        o.price = Math.round(o.price * 100) / 100;

        return o;
    }

    function orderPayload(o) {
        const previous = data.orders.find(
            x => x.id === o.id
        );

        const source = data.submissions.find(
            s => s.id === o.submissionId
        );

        const payload = {
            customer_name: o.customer,
            phone: o.phone || null,
            instagram: o.instagram || null,

            order_date: o.date,
            order_time: o.time || null,

            total_price: o.price,

            fulfillment_method:
                o.fulfillment === 'Delivery'
                    ? 'delivery'
                    : 'pickup',

            status: statusToDatabase(
                o.status || 'Confirmed'
            ),

            bouquet_description:
                o.occasion || 'Custom bouquet',

            owner_notes: o.notes || null
        };

        // Preserve existing copied customer and bouquet
        // information when editing an order.

        if (!previous) {
            payload.submission_id =
                o.submissionId || null;

            payload.email = source?.email || null;

            payload.delivery_area = source?.area || null;

            payload.bouquet_details = source
                ? {
                    roses: source.roses,
                    primary_colour: source.primary,
                    secondary_colour: source.secondary,
                    crowns: source.crowns,
                    butterflies: source.butterflies,
                    dahlia: source.dahlia,
                    plumeria: source.plumeria,
                    glitter: source.glitter,
                    gems: source.gems,
                    writing: source.writing,
                    message: source.message,
                    wrapping: source.wrapping,
                    customer_notes: source.notes
                }
                : {};
        }

        return payload;
    }

    // =========================================
    // SAVE AND AUTOSAVE ORDERS
    // =========================================

    async function saveOrder(closeAfter = false) {
        if (saving || deleting) return false;

        clearTimeout(autosaveTimer);

        let o;

        try {
            o = collectOrder();
        } catch (error) {
            editorStatus(error.message);
            return false;
        }

        saving = true;

        saveButton.disabled = true;

        editorStatus('Saving to Supabase…');

        const controls = [...form.elements];

        const previousDisabled = controls.map(
            control => control.disabled
        );

        controls.forEach(control => {
            control.disabled = true;
        });

        let success = false;

        try {
            const payload = orderPayload(o);

            let result;

            if (o.id) {
                const previous = data.orders.find(
                    x => x.id === o.id
                );

                if (!previous) {
                    throw new Error(
                        'This order no longer exists. Refresh the dashboard.'
                    );
                }

                result = await client
                    .from('orders')
                    .update(payload)
                    .eq('id', o.id)
                    .eq('updated_at', previous.updatedAt)
                    .select('*')
                    .single();

            } else {
                result = await client
                    .from('orders')
                    .insert(payload)
                    .select('*')
                    .single();
            }

            if (result.error) throw result.error;

            const saved = mapOrder(result.data);

            const index = data.orders.findIndex(
                x => x.id === saved.id
            );

            if (index >= 0) {
                data.orders[index] = saved;
            } else {
                data.orders.push(saved);
            }

            field('id').value = saved.id;

            $('#delete-order').hidden = false;

            $('#editor-title').textContent = 'Edit order';

            picker.value = saved.date.slice(0, 7);

            dirty = false;
            success = true;

            editorStatus('✓ Saved successfully.');

            render();

            if (closeAfter) {
                editor.close();

                Rose.notify(
                    'Order saved to the calendar.'
                );
            }

        } catch (error) {
            console.error('Order save failed:', error);

            if (error.code === '23505') {
                editorStatus(
                    'This request is already on the calendar.'
                );
            } else if (error.code === 'PGRST116') {
                editorStatus(
                    'This order may have changed on another device. Reopen it before saving again.'
                );
            } else {
                editorStatus(
                    'Save failed. Your changes have not been confirmed.'
                );
            }

        } finally {
            controls.forEach((control, index) => {
                control.disabled = previousDisabled[index];
            });

            saving = false;

            saveButton.disabled = false;
        }

        return success;
    }

    form.addEventListener('submit', event => {
        event.preventDefault();
        saveOrder(true);
    });

    function scheduleAutosave() {
        dirty = true;

        clearTimeout(autosaveTimer);

        if (!field('id').value) {
            editorStatus(
                'Select Save order to create this order.'
            );

            return;
        }

        editorStatus('Unsaved changes…');

        autosaveTimer = setTimeout(() => {
            if (
                editor.open &&
                dirty &&
                !saving &&
                !deleting &&
                form.checkValidity()
            ) {
                saveOrder(false);
            }
        }, 900);
    }

    form.addEventListener('input', scheduleAutosave);
    form.addEventListener('change', scheduleAutosave);

    // Prevent closing an order with unconfirmed edits.

    editor.addEventListener('cancel', event => {
        if (saving || deleting) {
            event.preventDefault();
            return;
        }

        if (dirty) {
            const discard = window.confirm(
                'Discard your unsaved changes?'
            );

            if (!discard) event.preventDefault();
        }
    });

    editor.addEventListener('click', event => {
        const close = event.target.closest(
            '.close-dialog, .close-action'
        );

        if (!close) return;

        if (
            saving ||
            deleting ||
            (
                dirty &&
                !window.confirm('Discard unsaved changes?')
            )
        ) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    }, true);

    editor.addEventListener('close', () => {
        clearTimeout(autosaveTimer);
        dirty = false;
    });

    window.addEventListener('beforeunload', event => {
        if (dirty || saving || deleting) {
            event.preventDefault();
            event.returnValue = '';
        }
    });

    // =========================================
    // SCHEDULE CUSTOMER SUBMISSIONS
    // =========================================

    $('#schedule-submission').addEventListener(
        'click',
        () => {
            if (!activeRequest) return;

            const s = activeRequest;

            if (
                data.orders.some(
                    o => o.submissionId === s.id
                )
            ) {
                return;
            }

            $('#submission-detail').close();

            editOrder(null, s.date);

            field('submissionId').value = s.id;

            for (const key of [
                'customer',
                'phone',
                'instagram',
                'occasion',
                'fulfillment',
                'time'
            ]) {
                field(key).value = s[key] || '';
            }

            field('notes').value = Rose.describe(s);

            field('price').value =
                s.estimate === null ? '' : s.estimate;

            $('#editor-title').textContent =
                'Schedule this request';

            dirty = true;

            editorStatus(
                s.estimate === null
                    ? 'Enter the confirmed price before saving.'
                    : 'Select Save order to add this request to your calendar.'
            );
        }
    );

    // =========================================
    // DELETE ORDERS AND SUBMISSIONS
    // =========================================

    function askDelete(copy, fn) {
        $('#delete-copy').textContent = copy;
        deleteTask = fn;
        $('#delete-confirm').showModal();
    }

    $('#confirm-delete').addEventListener(
        'click',
        async () => {
            if (!deleteTask || deleting || saving) return;

            const button = $('#confirm-delete');

            deleting = true;
            button.disabled = true;

            try {
                await deleteTask();

                $('#delete-confirm').close();

                deleteTask = null;

                render();

                Rose.notify('Deleted successfully.');

            } catch (error) {
                console.error('Delete failed:', error);

                $('#delete-copy').textContent =
                    'Unable to delete this item. Refresh and try again.';

            } finally {
                deleting = false;
                button.disabled = false;
            }
        }
    );

    $('#delete-confirm').addEventListener('close', () => {
        if (!deleting) deleteTask = null;
    });

    $('#delete-confirm').addEventListener(
        'cancel',
        event => {
            if (deleting) event.preventDefault();
        }
    );

    $('#delete-order').addEventListener('click', () => {
        if (saving || deleting) return;

        clearTimeout(autosaveTimer);

        const id = field('id').value;

        if (!id) return;

        askDelete(
            'Permanently delete this calendar order? The original customer submission will be kept.',
            async () => {
                const { data: removed, error } = await client
                    .from('orders')
                    .delete()
                    .eq('id', id)
                    .select('id')
                    .single();

                if (error || !removed) {
                    throw error || new Error('Delete failed.');
                }

                data.orders = data.orders.filter(
                    o => o.id !== id
                );

                dirty = false;

                editor.close();
            }
        );
    });

    $('#delete-submission').addEventListener(
        'click',
        () => {
            const id = activeRequest?.id;

            if (!id) return;

            askDelete(
                'Permanently delete this customer submission? Any scheduled calendar order will be kept.',
                async () => {
                    const { data: removed, error } =
                        await client
                            .from('submissions')
                            .delete()
                            .eq('id', id)
                            .select('id')
                            .single();

                    if (error || !removed) {
                        throw error || new Error(
                            'Delete failed.'
                        );
                    }

                    data.submissions =
                        data.submissions.filter(
                            s => s.id !== id
                        );

                    data.orders = data.orders.map(o =>
                        o.submissionId === id
                            ? { ...o, submissionId: '' }
                            : o
                    );

                    activeRequest = null;

                    $('#submission-detail').close();
                }
            );
        }
    );

    // =========================================
    // CALENDAR NAVIGATION
    // =========================================

    document.addEventListener('click', event => {
        const edit = event.target.closest('[data-edit]');
        const date = event.target.closest('[data-date]');
        const request = event.target.closest('[data-request]');

        if (edit) editOrder(edit.dataset.edit);

        if (date) editOrder(null, date.dataset.date);

        if (request) viewRequest(request.dataset.request);
    });

    $('#new-order').addEventListener('click', () => {
        editOrder(
            null,
            picker.value === Rose.today().slice(0, 7)
                ? Rose.today()
                : picker.value + '-01'
        );
    });

    function setMonth(value) {
        try {
            monthCells(value);
            picker.value = value;
        } catch {
            picker.value = Rose.today().slice(0, 7);
        }

        render();
    }

    picker.addEventListener('change', () => {
        setMonth(picker.value);
    });

    for (const [id, step] of [
        ['#prev-month', -1],
        ['#next-month', 1]
    ]) {
        $(id).addEventListener('click', () => {
            const [year, month] =
                picker.value.split('-').map(Number);

            const date = new Date(
                year,
                month - 1 + step,
                1
            );

            if (
                date.getFullYear() < 1000 ||
                date.getFullYear() > 9999
            ) return;

            setMonth(
                `${date.getFullYear()}-${
                    String(date.getMonth() + 1)
                        .padStart(2, '0')
                }`
            );
        });
    }

    $('#today-month').addEventListener('click', () => {
        setMonth(Rose.today().slice(0, 7));
    });

    document.querySelectorAll('[data-tab]').forEach(
        button => {
            button.addEventListener('click', () => {
                document.querySelectorAll('[data-tab]')
                    .forEach(x =>
                        x.setAttribute(
                            'aria-pressed',
                            x === button
                        )
                    );

                $('#calendar-panel').hidden =
                    button.dataset.tab !== 'calendar';

                $('#submissions-panel').hidden =
                    button.dataset.tab !== 'submissions';

                render();

                refresh();
            });
        }
    );

    $('#submission-search').addEventListener(
        'input',
        renderSubmissions
    );

    // =========================================
    // PRINT CALENDAR
    // =========================================

    function preparePrint() {
        const orders = monthOrders();

        const total = orders
            .filter(o => o.status !== 'Cancelled')
            .reduce((sum, o) => sum + o.price, 0);

        $('#print-area').innerHTML = `
            <h1>
                The Rose Room · ${esc(monthName(picker.value))}
            </h1>

            <p>
                ${orders.length} scheduled entries
                · Scheduled value: ${money(total)}
            </p>

            <div class="calendar">
                ${calendarHTML(orders, true)}
            </div>

            <div class="print-details">
                <h2>Full order details</h2>

                ${orders.length
                    ? orders.map(o => `
                        <article>
                            <h3>
                                ${esc(o.customer)}
                                · ${money(o.price)}
                            </h3>

                            <p class="print-meta">
                                ${esc(dateName(o.date))}
                                ${esc(o.time)}
                                · ${esc(o.status)}
                                · ${esc(o.fulfillment)}
                                · ${esc(o.occasion)}
                            </p>

                            <p class="print-meta">
                                Phone: ${esc(o.phone || '—')}
                                · Instagram: ${esc(o.instagram || '—')}
                            </p>

                            <div class="print-notes">
                                ${esc(
                                    o.notes ||
                                    'No additional notes.'
                                )}
                            </div>
                        </article>
                    `).join('')
                    : '<p>No orders scheduled.</p>'}
            </div>
        `;
    }

    $('#print-calendar').addEventListener('click', () => {
        preparePrint();
        window.print();
    });

    window.addEventListener('beforeprint', preparePrint);

    // =========================================
    // REFRESH BUTTON AND LIVE SYNCHRONIZATION
    // =========================================

    function initializeRefreshButton() {
        const button = document.createElement('button');

        button.type = 'button';
        button.className = 'button secondary';
        button.textContent = 'Refresh orders ↻';

        button.addEventListener('click', () => {
            refresh(true);
        });

        $('#print-calendar').insertAdjacentElement(
            'beforebegin',
            button
        );
    }

    function removeDemoNotice() {
        document.querySelectorAll('p, div').forEach(node => {
            if (
                node.children.length === 0 &&
                node.textContent.includes(
                    'Calendar storage is still local'
                )
            ) {
                node.textContent =
                    'Your orders and customer requests are securely synchronized with Supabase.';
            }
        });
    }

    async function initialize() {
        if (!client) {
            dashboardStatus(
                'Unable to connect to Supabase.'
            );

            return;
        }

        // Support the database's pending order status.

        const statusField = field('status');

        if (
            ![...statusField.options].some(
                option => option.value === 'Pending'
            )
        ) {
            statusField.add(
                new Option('Pending', 'Pending')
            );
        }

        removeDemoNotice();

        initializeRefreshButton();

        await refresh(true);

        // Refresh every 15 seconds when no dialog is open.

        setInterval(() => {
            if (
                !document.hidden &&
                !document.querySelector('dialog[open]') &&
                !saving &&
                !deleting
            ) {
                refresh();
            }
        }, 15000);

        // Refresh when returning to the dashboard.

        window.addEventListener('focus', () => {
            if (!document.querySelector('dialog[open]')) {
                refresh();
            }
        });

        document.addEventListener(
            'visibilitychange',
            () => {
                if (
                    !document.hidden &&
                    !document.querySelector('dialog[open]')
                ) {
                    refresh();
                }
            }
        );
    }

    initialize();

})();
