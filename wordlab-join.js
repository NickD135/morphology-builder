// Puts a newly signed-in teacher into a school. Used by teacher-login.html and teacher-signup.html.
// New school: created. School already on Word Labs: joined with its invite code, or asked to join
// (school_join_requests.sql), which gives the teacher their own space to use while they wait.
(function (root) {
  'use strict';
  function askNote(name) { return 'Teachers at ' + (name || 'your school') + ' on Word Labs will see your email address.'; }

  async function ensure(client) {
    var user = (await client.auth.getUser()).data.user;
    var meta = (user && user.user_metadata) || {};
    var name = meta.school_name || 'My School';
    function setUp(code) {
      return client.rpc('ensure_my_school', { p_school_name: name, p_postcode: meta.school_postcode || null, p_invite_code: code || null });
    }
    async function ask() {
      var r = await client.rpc('request_school_join', { p_school_id: meta.join_school_id || null, p_school_name: name, p_postcode: meta.school_postcode || null });
      if (r.error || !r.data || r.data.error) {
        console.warn('request_school_join failed:', r.error || r.data);
        await client.auth.signOut();
        return { error: 'no_school' };
      }
      return r.data;
    }
    // Chose "ask to join" on the sign-up form. If they already have a school, this just returns it.
    if (meta.join_school_id && !meta.join_invite_code) return ask();

    var res = await setUp(meta.join_invite_code), tries = 0;
    while (!res.error && res.data && (res.data.error === 'invalid_invite_code' || res.data.error === 'school_exists')) {
      var lead = res.data.error === 'school_exists' ? name + ' is already on Word Labs. Type its invite code' : "That invite code didn't match. Type it again";
      var typed = ++tries <= 3 ? root.prompt(lead + ', or leave this blank to ask to join. ' + askNote(name)) : null;
      if (typed === null) { await client.auth.signOut(); return { error: 'no_school' }; }
      if (!typed.trim()) return ask();
      res = await setUp(typed.trim().toUpperCase());
    }
    if (res.error) { console.warn('ensure_my_school failed:', res.error); return null; }
    if (res.data && res.data.error) { await client.auth.signOut(); return { error: 'no_school' }; }
    if (tries) { try { await client.auth.updateUser({ data: { join_invite_code: '' } }); } catch (e) {} }
    return res.data || null;
  }

  root.WLJoin = { ensure: ensure, askNote: askNote,
    FAILED: "We couldn't finish setting up your school. Log in again to type your school's invite code or ask to join, or email nick@wordlabs.app." };
})(window);
