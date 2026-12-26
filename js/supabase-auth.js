
'use strict';

// ============================================
// THE ROSE ROOM
// Owner authentication controller
// ============================================

(async function () {

    const client = window.roseSupabase;
    const status = document.querySelector('#auth-status');
    const form = document.querySelector('#login-form');
    const main = document.querySelector('#main');

    const dashboard =
        document.body.dataset.page === 'dashboard';

    let leaving = false;

    function say(message) {
        if (status) {
            status.textContent = message;
        }
    }

    function hideDashboard() {
        if (dashboard && main) {
            main.hidden = true;
            main.inert = true;
            main.style.display = 'none';
        }
    }

    function showDashboard() {
        if (dashboard && main && !leaving) {
            main.hidden = false;
            main.inert = false;
            main.style.display = '';
        }
    }

    // Verify the current authenticated user
    // against the authorized owners table.

    async function verifyOwner() {

        const {
            data: { user },
            error
        } = await client.auth.getUser();

        if (error || !user) {
            return false;
        }

        const result = await client
            .from('owners')
            .select('user_id')
            .eq('user_id', user.id)
            .maybeSingle();

        if (result.error) {
            throw result.error;
        }

        return Boolean(result.data);
    }

    // Sign out and return to owner login.

    async function logout() {

        leaving = true;

        say('Signing out…');

        const { error } = await client.auth.signOut();

        if (error) {
            leaving = false;
            say('Sign-out failed. Please try again.');
            return;
        }

        hideDashboard();

        window.location.replace('owner.html');
    }

    // Load dashboard controller only after
    // the owner account has been verified.

    function loadDashboard() {

        const script = document.createElement('script');

        script.src = 'js/dashboard.js';

        script.onload = function () {

            if (leaving) return;

            showDashboard();
            say('');

        };

        script.onerror = function () {

            hideDashboard();

            say(
                'Dashboard could not load. Refresh the page to retry.'
            );

        };

        document.body.appendChild(script);
    }

    try {

        if (!client) {
            throw new Error('Supabase configuration missing.');
        }

        // ====================================
        // PROTECTED DASHBOARD
        // ====================================

        if (dashboard) {

            hideDashboard();

            const logoutButton =
                document.querySelector('#logout');

            if (logoutButton) {
                logoutButton.addEventListener('click', logout);
            }

            client.auth.onAuthStateChange(function (event) {

                if (event === 'SIGNED_OUT') {

                    leaving = true;

                    hideDashboard();

                    window.location.replace('owner.html');
                }

            });

            say('Verifying owner access…');

            const authorized = await verifyOwner();

            if (!authorized) {

                hideDashboard();

                window.location.replace('owner.html');

                return;
            }

            if (!leaving) {
                loadDashboard();
            }

        }

        // ====================================
        // OWNER LOGIN PAGE
        // ====================================

        else if (form) {

            const button = form.querySelector(
                'button[type="submit"]'
            );

            form.addEventListener('submit', async function (event) {

                event.preventDefault();

                button.disabled = true;

                say('Signing in…');

                const email =
                    form.elements.email.value.trim();

                const password =
                    form.elements.password.value;

                try {

                    const { error } =
                        await client.auth.signInWithPassword({
                            email: email,
                            password: password
                        });

                    if (error) {

                        say(
                            'Sign-in failed. Check your email and password.'
                        );

                        return;
                    }

                    const authorized = await verifyOwner();

                    if (!authorized) {

                        await client.auth.signOut();

                        say(
                            'This account is not authorized to access The Rose Room dashboard.'
                        );

                        return;
                    }

                    say('Login successful. Opening dashboard…');

                    window.location.replace('dashboard.html');

                } catch (error) {

                    console.error(
                        'Owner authentication error:',
                        error
                    );

                    say(
                        'Unable to verify owner access. Please try again.'
                    );

                } finally {

                    form.elements.password.value = '';

                    button.disabled = false;
                }

            });

            button.disabled = false;

            say('');

        }

    } catch (error) {

        console.error(
            'Rose Room authentication error:',
            error
        );

        hideDashboard();

        say(
            'Unable to connect to secure authentication. Check your connection and refresh.'
        );

    }

})();
