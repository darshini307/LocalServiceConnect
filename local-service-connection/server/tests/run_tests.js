// Simple integration test script for backend APIs
const base = 'http://localhost:3000';
const fetch = global.fetch || require('node:node-fetch');

async function run() {
  try {
    console.log('1) Logging in as seeded user...');
    let res = await fetch(base + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'john@example.com', password: 'password123' })
    });
    if (!res.ok) throw new Error('Login failed');
    const { token } = await res.json();
    console.log(' -> token obtained');

    console.log('2) Fetching bookings...');
    res = await fetch(base + '/api/bookings', { headers: { 'x-auth-token': token } });
    if (!res.ok) throw new Error('GET bookings failed');
    const bookings = await res.json();
    console.log(' -> bookings:', bookings.length);

    console.log('3) Creating a booking...');
    res = await fetch(base + '/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-auth-token': token }, body: JSON.stringify({ provider_id: 2, service_id: 1 }) });
    if (!res.ok) throw new Error('Create booking failed');
    const created = await res.json();
    console.log(' -> created booking id', created.id);

    console.log('4) Updating booking status...');
    res = await fetch(base + `/api/bookings/${created.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'x-auth-token': token }, body: JSON.stringify({ status: 'accepted' }) });
    if (!res.ok) throw new Error('Update booking failed');
    const updated = await res.json();
    console.log(' -> updated status', updated.status);

    console.log('5) Creating a review...');
    res = await fetch(base + '/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-auth-token': token }, body: JSON.stringify({ booking_id: created.id, reviewee_id: 2, rating: 5, comment: 'Integration test review' }) });
    if (!res.ok) throw new Error('Create review failed');
    const review = await res.json();
    console.log(' -> review id', review.id);

    console.log('6) Fetch reviews for reviewee 2');
    res = await fetch(base + '/api/reviews?reviewee_id=2');
    if (!res.ok) throw new Error('GET reviews failed');
    const revs = await res.json();
    console.log(' -> reviews count', revs.length);

    console.log('Integration tests passed');
    process.exit(0);
  } catch (err) {
    console.error('Integration tests failed:', err.message || err);
    process.exit(1);
  }
}

run();
