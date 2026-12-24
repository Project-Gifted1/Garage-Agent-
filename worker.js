// Smartcar sign-in, kept for later and switched off. Nothing on the site uses it.
// It answers "off" unless SMARTCAR_ENABLED is set to "true" on the worker.
const HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const COOKIE = '__Host-ga_state';
const reply = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } });
const CLEAR = { 'Set-Cookie': `${COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0` };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== 'GET') return reply({ error: 'method_not_allowed' }, 405);
    if (env.SMARTCAR_ENABLED !== 'true') return reply({ status: 'off', message: 'Car connection is switched off.' }, url.pathname === '/' ? 200 : 503);
    if (!env.SMARTCAR_CLIENT_ID || !env.SMARTCAR_CLIENT_SECRET || !env.SMARTCAR_REDIRECT_URI) return reply({ error: 'not_configured' }, 503);

    if (url.pathname === '/login') {
      const state = crypto.randomUUID();
      const to = new URL('https://connect.smartcar.com/oauth/authorize');
      to.search = new URLSearchParams({ response_type: 'code', client_id: env.SMARTCAR_CLIENT_ID, redirect_uri: env.SMARTCAR_REDIRECT_URI, scope: 'read_vehicle_info read_odometer', mode: 'live', state }).toString();
      return new Response(null, { status: 302, headers: { Location: to.toString(), 'Cache-Control': 'no-store', 'Set-Cookie': `${COOKIE}=${state}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600` } });
    }

    if (url.pathname === '/oauth/callback') {
      const sent = url.searchParams.get('state');
      const kept = (request.headers.get('Cookie') || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
      if (!sent || !kept || sent !== kept) return reply({ error: 'sign_in_expired' }, 400, CLEAR);
      const code = url.searchParams.get('code');
      if (!code) return reply({ error: 'sign_in_cancelled' }, 400, CLEAR);
      try {
        const got = await fetch('https://auth.smartcar.com/oauth/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + btoa(`${env.SMARTCAR_CLIENT_ID}:${env.SMARTCAR_CLIENT_SECRET}`) },
          body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: env.SMARTCAR_REDIRECT_URI })
        });
        if (!got.ok) return reply({ error: 'sign_in_failed' }, 502, CLEAR);
        const auth = { headers: { Authorization: `Bearer ${(await got.json()).access_token}` } };
        const read = async path => { const r = await fetch(`https://api.smartcar.com/v2.0/vehicles${path}`, auth); if (!r.ok) throw new Error('read'); return r.json(); };
        const id = (await read('')).vehicles?.[0];
        if (!id) return reply({ error: 'no_car_found' }, 404, CLEAR);
        const path = '/' + encodeURIComponent(id);
        const [car, odo] = await Promise.all([read(path), read(path + '/odometer')]);
        // Access tokens and the car's ID stay here. Only these four facts go back.
        return reply({ make: car.make, model: car.model, year: car.year, odometer_km: odo.distance }, 200, CLEAR);
      } catch { return reply({ error: 'car_not_reached' }, 502, CLEAR); }
    }
    return reply({ error: 'not_found' }, 404);
  }
};
