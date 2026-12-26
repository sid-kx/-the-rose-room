
'use strict';

// =============================================
// THE ROSE ROOM
// Live customer order system
// =============================================

(() => {

    const {
        esc,
        money,
        estimate,
        colours
    } = Rose;

    const f = document.querySelector('#order-form');

    const el = name => f.elements.namedItem(name);

    const params = new URLSearchParams(location.search);

    const button = f.querySelector('[type=submit]');

    const status = document.querySelector('#order-status');

    const client = window.roseSupabase;

    let submitting = false;

    // =========================================
    // COLOUR SELECTION
    // =========================================

    function swatches(id, name, names, selected) {

        document.querySelector(id).innerHTML = names.map(n => `

            <label class="swatch"
                   style="--swatch:${colours[n] || '#302d27'}">

                <input
                    type="radio"
                    name="${name}"
                    value="${n === 'None' ? '' : esc(n)}"
                    ${n === selected ? 'checked' : ''}
                    ${name === 'primary' ? 'required' : ''}
                >

                <i aria-hidden="true"></i>

                ${esc(n)}

            </label>

        `).join('');

    }

    swatches(
        '#primary-colours',
        'primary',
        Object.keys(colours).filter(c => c !== 'Gold'),

        Object.hasOwn(colours, params.get('colour')) &&
        params.get('colour') !== 'Gold'

            ? params.get('colour')
            : 'Blush pink'
    );

    swatches(
        '#secondary-colours',
        'secondary',
        [
            'None',
            'White',
            'Black',
            'Gold',
            'Baby blue',
            'Pastel pink',
            'Peach'
        ],
        'None'
    );

    // =========================================
    // INITIAL FORM SETTINGS
    // =========================================

    if (Object.hasOwn(Rose.prices, params.get('roses'))) {

        el('roses').value = params.get('roses');

    }

    el('date').min = Rose.today();

    // =========================================
    // COLLECT FORM DATA
    // =========================================

    function value() {

        const o = Object.fromEntries(new FormData(f));

        o.roses = el('roses').value === 'custom'

            ? Number(el('customCount').value)
            : Number(el('roses').value);

        for (const key of ['glitter', 'gems', 'writing']) {

            o[key] = el(key).checked;

        }

        for (const key of [
            'crowns',
            'butterflies',
            'dahlia',
            'plumeria'
        ]) {

            o[key] = Number(el(key).value);

        }

        return o;

    }

    // =========================================
    // LIVE BOUQUET ESTIMATE
    // =========================================

    function update() {

        const custom = el('roses').value === 'custom';

        document.querySelector(
            '#custom-count-label'
        ).hidden = !custom;

        el('customCount').required = custom;
        el('customCount').disabled = !custom;

        // Writing options

        const writing = el('writing').checked;

        document.querySelector(
            '#writing-label'
        ).hidden = !writing;

        el('message').required = writing;
        el('message').disabled = !writing;

        // Delivery options

        const delivery =
            el('fulfillment').value === 'Delivery';

        document.querySelector(
            '#delivery-label'
        ).hidden = !delivery;

        el('area').required = delivery;
        el('area').disabled = !delivery;

        // Date availability notice

        const date = el('date').value;

        document.querySelector('#date-hint').hidden =

            !date ||

            (
                (
                    new Date(date + 'T12:00:00') -
                    new Date(Rose.today() + 'T12:00:00')
                ) / 86400000 >= 5
            );

        try {

            const o = value();

            const e = estimate(o);

            document.querySelector(
                '#estimate-lines'
            ).innerHTML =

                (
                    e.total === null

                        ? '<div><dt>Custom rose count</dt><dd>Quote required</dd></div>'

                        : ''
                )

                +

                e.lines.map(([title, price]) => `

                    <div>

                        <dt>${esc(title)}</dt>

                        <dd>${money(price)}</dd>

                    </div>

                `).join('');

            document.querySelector(
                '#estimate-total'
            ).textContent =

                e.total === null

                    ? 'Quote required'
                    : money(e.total);

            document.querySelector(
                '#flower-total'
            ).textContent =

                `${e.flowers} total flowers`;

            document.querySelector(
                '#colour-summary'
            ).textContent =

                o.primary +

                (
                    o.secondary

                        ? ' + ' + o.secondary
                        : ''
                );

            if (!submitting && client) {

                status.textContent = '';

            }

        } catch (error) {

            if (!submitting) {

                status.textContent = error.message;

            }

            document.querySelector(
                '#estimate-total'
            ).textContent = 'Check quantities';

        }

    }

    f.addEventListener('input', update);

    f.addEventListener('change', update);

    update();

    // =========================================
    // SUBMIT REQUEST TO SUPABASE
    // =========================================

    f.addEventListener('submit', async event => {

        event.preventDefault();

        if (submitting) return;

        if (!client) {

            status.textContent =
                'Unable to connect to the ordering system. Please refresh.';

            return;

        }

        submitting = true;

        button.disabled = true;

        button.textContent = 'Sending request…';

        status.textContent =
            'Sending your bouquet request to The Rose Room…';

        try {

            const o = value();

            o.customer = (o.customer || '').trim();

            o.phone = (o.phone || '').trim();

            // Validate customer information

            if (
                !o.customer ||
                o.phone.replace(/\D/g, '').length < 7
            ) {

                throw new Error(
                    'Please enter a valid name and phone number.'
                );

            }

            // Validate requested date

            if (
                !Rose.dateValid(o.date) ||
                o.date < Rose.today()
            ) {

                throw new Error(
                    'Please choose today or a future date.'
                );

            }

            // Validate writing

            if (
                o.writing &&
                !(o.message || '').trim()
            ) {

                throw new Error(
                    'Please enter your ribbon message.'
                );

            }

            // Validate delivery information

            if (
                o.fulfillment === 'Delivery' &&
                !(o.area || '').trim()
            ) {

                throw new Error(
                    'Please enter your delivery area.'
                );

            }

            // Validate bouquet quantities

            estimate(o);

            // Send only the expected customer fields

            const payload = {

                customer: o.customer,

                phone: o.phone,

                instagram: o.instagram || '',

                roses: o.roses,

                primary: o.primary,

                secondary: o.secondary || '',

                crowns: o.crowns,

                butterflies: o.butterflies,

                dahlia: o.dahlia,

                plumeria: o.plumeria,

                glitter: o.glitter,

                gems: o.gems,

                writing: o.writing,

                message: o.message || '',

                occasion: o.occasion || '',

                fulfillment: o.fulfillment,

                area: o.area || '',

                date: o.date,

                notes: o.notes || ''

            };

            // Call the Supabase Edge Function

            const { data, error } =

                await client.functions.invoke(

                    'submit-order',

                    {
                        body: payload
                    }

                );

            if (error) {

                let message =
                    'Unable to send your request. Please try again.';

                // Read a safe error message from the function

                if (
                    error.context &&
                    typeof error.context.json === 'function'
                ) {

                    try {

                        const response =
                            await error.context.json();

                        if (
                            typeof response.error === 'string'
                        ) {

                            message = response.error;

                        }

                    } catch {

                        // Keep the default error message.

                    }

                }

                console.error(
                    'Order submission failed:',
                    error
                );

                throw new Error(message);

            }

            if (
                !data ||
                !data.success ||
                !data.reference
            ) {

                throw new Error(
                    'The request could not be confirmed. Please contact The Rose Room before retrying.'
                );

            }

            // Display the database-generated reference

            document.querySelector(
                '#request-reference'
            ).textContent =

                'Request reference: ' +

                data.reference.slice(0, 8).toUpperCase();

            // Display the authoritative server estimate

            const confirmedEstimate =

                document.querySelector(
                    '#confirmed-estimate'
                );

            if (confirmedEstimate) {

                if (
                    data.quote_required ||
                    data.estimated_price === null
                ) {

                    confirmedEstimate.textContent =
                        'A custom quote will be provided.';

                } else {

                    confirmedEstimate.textContent =

                        'Estimated total: ' +

                        money(Number(data.estimated_price)) +

                        ' CAD';

                }

            }

            // Display success message

            document.querySelector(
                '#order-success'
            ).showModal();

            // Reset form after successful submission

            f.reset();

            el('date').min = Rose.today();

            update();

            status.textContent =
                'Your request was successfully received.';

        } catch (error) {

            status.textContent =

                error.message ||

                'Something went wrong. Please try again.';

        } finally {

            submitting = false;

            button.disabled = false;

            button.innerHTML =
                'Submit order request <span>→</span>';

        }

    });

    // =========================================
    // INITIALIZE ORDERING SYSTEM
    // =========================================

    if (client) {

        button.disabled = false;

        status.textContent = '';

        console.log(
            'Rose Room ordering system initialized.'
        );

    } else {

        button.disabled = true;

        status.textContent =
            'Ordering is temporarily unavailable. Please refresh.';

        console.error(
            'Supabase client unavailable.'
        );

    }

})();
