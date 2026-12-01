/* ============================================================================
   layout.js - shared code for every page after login

   What is in here:
     1. Storage helpers        save and load things in this browser
     2. Preferences            color theme and text size
     3. Page frame             header, sliding sidebars, bottom nav
     4. Pop-up windows         confirm, pick one, pick many
     5. People                 sample people, follower counts, search
     6. Rows with buttons      the Add / request lists
     7. Posts                  cards, likes, comments, repost, delete
     8. Create a tab or group  shared by add-tab.html and create-group.html

   Everything is saved in this browser only (localStorage). Other people
   can't see it until the site has a backend.
   ========================================================================== */
(function () {
  'use strict';

  const LOGO = 'Images/YourPageLOGO.jpg';

  /* ---------- 1. Storage helpers ---------- */

  // Read a saved value, or return the fallback if there is none.
  function S(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value === null ? fallback : value;
    } catch (e) {
      return fallback;
    }
  }

  // Save a value. Browsers can refuse (storage full or blocked), so never throw.
  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* ignore */ }
  }

  const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  const esc = text => String(text).replace(/[&<>"]/g, c => ESCAPES[c]);

  const $ = id => document.getElementById(id);

  /* ---------- 2. Preferences ---------- */

  const prefs = S('prefs', { theme: 'white', size: 100, cc: true });
  if (!prefs.theme) prefs.theme = prefs.night ? 'night' : 'white';   // older saved settings
  document.documentElement.style.fontSize = prefs.size + '%';
  document.body.classList.toggle('night', prefs.theme === 'night');
  document.body.classList.toggle('white', prefs.theme === 'white');

  /* ---------- 3. Page frame ---------- */

  const current = S('current', null); // the selected tab or group: { type, name }

  // One sidebar: a title, the tabs or groups in it, and an ADD button.
  function sidebar(side, title, names, type, emptyText, addHref, addLabel) {
    const items = names.length
      ? names.map(name => {
          const selected = current && current.type === type && current.name === name;
          return `<div class="item">
            <a class="pill${selected ? ' sel' : ''}" href="main.html" data-type="${type}" data-name="${esc(name)}">${esc(name)}</a>
            <a class="gear" href="manage.html?type=${type}&name=${encodeURIComponent(name)}" title="Settings" aria-label="Settings for ${esc(name)}">&#9881;</a>
          </div>`;
        }).join('')
      : `<p class="muted">${emptyText}</p>`;
    return `<aside class="rail ${side}"><h2>${title}</h2>${items}<a class="pill add" href="${addHref}">${addLabel}</a></aside>`;
  }

  function buildFrame() {
    const onHome = document.body.hasAttribute('data-home');
    const heading = onHome && current ? current.name : (document.body.dataset.title || '');

    const frame = document.createElement('div');
    frame.innerHTML = `
      <header class="bar">
        <a href="main.html" data-clear><img class="logo" src="${LOGO}" alt="Your Page"></a>
        <h1>${esc(heading)}</h1>
      </header>
      <div class="shell"><main class="center"></main></div>
      <div class="drawer" id="drawer">
        <div class="drawer-panel" id="drawerPanel">
          <h2>Helpful links</h2>
          <ul class="plain">
            <li><a href="https://www.w3.org/WAI/fundamentals/accessibility-intro/" target="_blank" rel="noopener">Web accessibility basics (W3C)</a></li>
            <li><a href="https://www.commonsensemedia.org/articles/social-media" target="_blank" rel="noopener">Staying safe on social media</a></li>
            <li><a href="https://pages.github.com/" target="_blank" rel="noopener">How this site is hosted (GitHub Pages)</a></li>
          </ul>
        </div>
        <button type="button" class="drawer-handle" id="helpLinks" aria-expanded="false" aria-controls="drawerPanel">Helpful links</button>
      </div>
      ${sidebar('left', 'Social tabs', S('tabs', []), 'tab', 'No tabs yet', 'add-tab.html', 'ADD social tab')}
      ${sidebar('right', 'Social groups', S('groups', []), 'group', 'No groups yet', 'groups.html', 'ADD social group')}
      <button class="handle left" data-side="L" aria-expanded="false">Social tabs</button>
      <button class="handle right" data-side="R" aria-expanded="false">Social groups</button>
      <div class="scrim"></div>
      <nav class="bottom">
        <a href="following.html">Accounts</a>
        <a href="saved.html">Saved</a>
        <a href="post.html">Post</a>
        <a href="account.html">Your account</a>
        <a href="your-page.html">Your page</a>
      </nav>`;

    document.body.insertBefore(frame, document.body.firstChild);
    frame.querySelector('.center').appendChild($('content'));
    return frame;
  }

  // The "Helpful links" drawer sits just above the bottom menu.
  // It slides up when hovered, focused or clicked.
  function setUpDrawer() {
    const drawer = $('drawer');
    const handle = $('helpLinks');
    const nav = document.querySelector('.bottom');
    const sync = () => {
      drawer.style.setProperty('--navh', nav.offsetHeight + 'px');
      handle.setAttribute('aria-expanded', String(drawer.classList.contains('open') || drawer.matches(':hover, :focus-within')));
    };
    handle.addEventListener('click', () => { drawer.classList.toggle('open'); sync(); });
    drawer.addEventListener('mouseenter', sync);
    drawer.addEventListener('mouseleave', sync);
    drawer.addEventListener('focusin', sync);
    drawer.addEventListener('focusout', sync);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { drawer.classList.remove('open'); handle.blur(); sync(); } });
    document.addEventListener('click', e => { if (!drawer.contains(e.target)) { drawer.classList.remove('open'); sync(); } });
    if (window.ResizeObserver) new ResizeObserver(sync).observe(nav);
    sync();
  }

  // Sidebars stay hidden until the person opens one.
  function setUpSidebars(frame) {
    const closeAll = () => {
      document.body.classList.remove('open-L', 'open-R');
      frame.querySelectorAll('.handle').forEach(h => h.setAttribute('aria-expanded', 'false'));
    };

    frame.querySelectorAll('.handle').forEach(handle => {
      handle.addEventListener('click', () => {
        const openClass = 'open-' + handle.dataset.side;
        const wasOpen = document.body.classList.contains(openClass);
        closeAll();
        if (!wasOpen) {
          document.body.classList.add(openClass);
          handle.setAttribute('aria-expanded', 'true');
        }
      });
    });
    frame.querySelector('.scrim').addEventListener('click', closeAll);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });

    // Picking a tab or group remembers it, so its name shows in the orange box.
    // Clicking the logo clears the selection.
    frame.addEventListener('click', e => {
      const link = e.target.closest('a');
      if (!link) return;
      if (link.dataset.name) save('current', { type: link.dataset.type, name: link.dataset.name });
      else if (link.hasAttribute('data-clear')) save('current', null);
    });
  }

  setUpSidebars(buildFrame());
  setUpDrawer();

  /* ---------- 4. Pop-up windows ---------- */

  // Shows a window and resolves when a button inside it is clicked.
  //   html          what goes inside the window
  //   valueOf       turns the clicked button into the result
  //   cancelValue   the result when the person presses Esc or clicks outside
  function modal(html, valueOf, cancelValue) {
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'modal show';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.innerHTML = `<div class="dialog card">${html}</div>`;

      const finish = value => {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
        resolve(value);
      };
      const onKey = e => { if (e.key === 'Escape') finish(cancelValue); };

      overlay.addEventListener('click', e => {
        if (e.target === overlay) return finish(cancelValue);
        const button = e.target.closest('button');
        if (button && !button.disabled) finish(valueOf(button, overlay));
      });
      document.addEventListener('keydown', onKey);
      document.body.appendChild(overlay);
      (overlay.querySelector('input, button:not([disabled])') || overlay).focus();
    });
  }

  // "Are you sure?" -> true or false
  function confirmBox(message, yesLabel) {
    return modal(
      `<p>${esc(message)}</p>
       <div class="btn-row">
         <button class="btn" data-value="">Cancel</button>
         <button class="btn danger" data-value="yes">${esc(yesLabel)}</button>
       </div>`,
      button => button.dataset.value === 'yes',
      false
    );
  }

  // Pick one. items = [{ label, off }] (off greys the item out).
  // Resolves with the chosen label, or '' if cancelled.
  function pick(title, items, emptyText) {
    const buttons = items.map(item => `<button class="btn gpick" data-value="${esc(item.label)}"${item.off ? ' disabled' : ''}>${esc(item.label)}${item.off ? ' (added)' : ''}</button>`);
    return modal(
      `<p><b>${esc(title)}</b></p>
       ${buttons.length ? buttons.join('') : `<p>${esc(emptyText)}</p>`}
       <button class="btn" data-value="">Cancel</button>`,
      button => button.dataset.value,
      ''
    );
  }

  // Pick several with checkboxes. Resolves with an array of labels, or null if cancelled.
  function pickMany(title, items, selected, emptyText) {
    const boxes = items.map((item, i) => `<label class="opt"><input type="checkbox" data-index="${i}"${selected.includes(item) ? ' checked' : ''}> ${esc(item)}</label>`);
    return modal(
      `<p><b>${esc(title)}</b></p>
       ${boxes.length ? boxes.join('') : `<p>${esc(emptyText)}</p>`}
       <div class="btn-row">
         <button class="btn" data-value="">Cancel</button>
         <button class="btn main" data-value="done">Done</button>
       </div>`,
      (button, overlay) => button.dataset.value === 'done'
        ? [...overlay.querySelectorAll('input:checked')].map(box => items[+box.dataset.index])
        : null,
      null
    );
  }

  /* ---------- 5. People ---------- */

  // Placeholder people until real accounts exist.
  const PEOPLE = [
    'Maya Brooks', 'Jordan Lee', 'Sam Rivera', 'Alex Chen', 'Priya Patel', 'Chris Walker',
    'Taylor Morgan', 'Jamie Fox', 'Riley Cooper', 'Devon Hayes', 'Morgan Reed', 'Casey Nguyen',
    'Avery Stone', 'Quinn Parker', 'Skyler Diaz', 'Harper Lane', 'Rowan Ellis', 'Emerson Hart',
    'Logan Price', 'Parker Quinn', 'Reese Bailey', 'Drew Foster', 'Kai Mitchell', 'Noor Hassan'
  ];

  // Made-up follower count: the same name always gets the same number.
  function followerCount(name) {
    let hash = 7;
    for (const char of String(name)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    const count = 20 + hash % 4000;
    return hash % 5 === 0 ? count * 9 : count;
  }

  function shortNumber(n) {
    if (n < 1000) return String(n);
    return (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k';
  }

  const followerText = name => shortNumber(followerCount(name)) + ' followers';

  function editDistance(a, b) {
    const d = [];
    for (let i = 0; i <= a.length; i++) d[i] = [i];
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        d[i][j] = Math.min(
          d[i - 1][j] + 1,
          d[i][j - 1] + 1,
          d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
        );
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
      }
    }
    return d[a.length][b.length];
  }

  // Search people. Never lists everyone: best matches first, at most `limit`.
  // Best to worst: starts the name, starts a word, appears inside, close spelling.
  function findPeople(query, limit = 6) {
    const q = String(query).trim().toLowerCase();
    if (!q) return [];

    const matches = [];
    PEOPLE.forEach(name => {
      const lower = name.toLowerCase();
      const words = lower.split(' ');
      let score = 99;

      if (lower.startsWith(q)) score = 0;
      else if (words.some(w => w.startsWith(q))) score = 1;
      else if (lower.includes(q)) score = 2;
      else if (q.length >= 3) {
        const distance = Math.min(
          editDistance(lower.slice(0, q.length), q),
          ...words.map(w => editDistance(w.slice(0, q.length), q))
        );
        if (distance <= (q.length >= 5 ? 2 : 1)) score = 3 + distance;
      }
      if (score < 99) matches.push([score, name]);
    });

    return matches
      .sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]))
      .slice(0, limit)
      .map(match => match[1]);
  }

  // Everyone you put in your tabs ('tab') or invited to your groups ('group').
  function peopleIn(kind) {
    const members = S('members', {});
    const names = [];
    S(kind === 'tab' ? 'tabs' : 'groups', []).forEach(container => {
      (members[kind + ':' + container] || []).forEach(person => {
        if (!names.includes(person)) names.push(person);
      });
    });
    return names;
  }

  // A few suggestions: people already in your groups.
  const suggested = (limit = 5) => peopleIn('group').slice(0, limit);

  // People you follow: in a tab or invited to a group.
  const following = () => [...new Set([...peopleIn('tab'), ...peopleIn('group')])];

  /* ---------- 6. Rows with buttons ---------- */
  function rows(el, items, label, doneLabel, onToggle) {
    el.innerHTML = items.map((item, i) => `
      <div class="row" data-n="${esc(item[0]).toLowerCase()}">
        <span class="icon">icon</span>
        <span class="name">${esc(item[0])}</span>
        ${item[1] ? `<span class="chip">${esc(item[1])}</span>` : ''}
        <button class="btn" data-i="${i}">${label}</button>
      </div>`).join('');

    el.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (!button) return;
      const on = button.classList.toggle('on');
      button.textContent = on ? doneLabel : label;
      if (onToggle) onToggle(items[button.dataset.i][0], on);
    });

    const search = $('q');
    if (search) {
      search.addEventListener('input', () => {
        el.querySelectorAll('.row').forEach(row => {
          row.hidden = !row.dataset.n.includes(search.value.toLowerCase());
        });
      });
    }
  }

  /* ---------- 7. Posts ---------- */
  function videoDB() {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('yourpage-videos', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('videos');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
  }
  function videoRequest(mode, run) {
    return videoDB().then(db => new Promise((resolve, reject) => {
      const tx = db.transaction('videos', mode);
      const request = run(tx.objectStore('videos'));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    }));
  }
  const putVideo = (key, blob) => videoRequest('readwrite', store => store.put(blob, key));
  const getVideo = key => videoRequest('readonly', store => store.get(key));
  const delVideo = key => videoRequest('readwrite', store => store.delete(key)).catch(() => {});

  // Gives every <video data-vid="..."> on the page its picture.
  const videoUrls = {};
  function loadVideos(el) {
    el.querySelectorAll('video[data-vid]').forEach(async video => {
      const key = video.dataset.vid;
      try {
        if (!videoUrls[key]) {
          const blob = await getVideo(key);
          if (blob) videoUrls[key] = URL.createObjectURL(blob);
        }
      } catch (e) { /* handled below */ }
      if (videoUrls[key]) video.src = videoUrls[key];
      else video.replaceWith(Object.assign(document.createElement('p'), { className: 'meta', textContent: 'This video is not saved in this browser.' }));
    });
  }

  const me = () => S('account', {}).user || 'You';

  function getPosts() {
    const posts = S('posts', []);
    let changed = false;
    posts.forEach(post => {
      if (!post.id) { post.id = Date.now() + Math.random(); changed = true; }
      if (!post.likes) { post.likes = []; post.dislikes = []; changed = true; }
      if (!post.comments) { post.comments = []; changed = true; }
    });
    if (changed) save('posts', posts);
    return posts;
  }

  // Old posts stored one friend and one group as text. New posts store lists.
  const tagsOf = post => ({
    friends: post.friends || (post.friend ? [post.friend] : []),
    groups: post.groups || (post.group ? [post.group] : [])
  });

  const nameList = names => names.length ? names.map(esc).join(', ') : 'No one yet';

  // The caption bar: description, then #tags, friends and groups.
  function captionHtml(post) {
    const tagged = tagsOf(post);
    const parts = [
      post.tags ? esc(post.tags) : '',
      tagged.friends.length ? 'with ' + tagged.friends.map(esc).join(', ') : '',
      tagged.groups.length ? 'in ' + tagged.groups.map(esc).join(', ') : ''
    ].filter(Boolean);
    const tagLine = parts.length ? `<div class="ctags">${parts.join(' &middot; ')}</div>` : '';
    return `<div class="cap">${esc(post.desc || 'Caption')}${tagLine}</div>`;
  }

  function commentsHtml(post) {
    const list = post.comments.length
      ? post.comments.map(c => `<p><b>${esc(c.by)}:</b> ${esc(c.text)}</p>`).join('')
      : '<p class="muted">No comments yet</p>';
    return `<div class="cbox">
      <div class="clist">${list}</div>
      <div class="cform">
        <input class="field cin" placeholder="Write a comment" maxlength="300">
        <button class="btn" data-act="send">Send</button>
      </div>
    </div>`;
  }

  // Who posted it (older posts didn't save a name, so they show yours).
  const authorOf = post => post.author || me();

  // The top of a post: the poster's icon (their first letter) and name.
  function headerHtml(post) {
    const name = authorOf(post);
    const icon = (post.mine || name === me()) ? S('account', {}).icon : '';   // only your own posts show your picture
    const face = icon
      ? `<img class="avatar" src="${esc(icon)}" alt="">`
      : `<span class="avatar" aria-hidden="true">${esc(name.charAt(0).toUpperCase())}</span>`;
    return `<div class="phead">${face}<span class="pname">${esc(name)}</span></div>`;
  }

  // One post. `owner` is true on Your page (shows who liked it, and Delete).
  function postHtml(post, owner, commentsOpen) {
    const user = me();
    return `<article class="card pc" data-id="${post.id}">
      ${headerHtml(post)}
      ${post.vid ? `<figure class="pvid">
        <video class="pvideo" controls preload="metadata" data-vid="${esc(post.vid)}" aria-label="${esc(post.desc ? 'Video: ' + post.desc : 'Video posted on YourPage')}"></video>
        ${post.transcript ? `<details class="transcript"><summary>Transcript</summary><p>${esc(post.transcript)}</p></details>` : ''}
      </figure>` : ''}
      ${post.img ? `<img class="pimg" src="${esc(post.img)}" alt="${esc(post.desc ? 'Photo: ' + post.desc : 'Photo posted on YourPage')}">` : ''}
      ${captionHtml(post)}
      <div class="acts">
        <button class="circ green${post.likes.includes(user) ? ' on' : ''}" data-act="like" aria-label="Like">&#128077;<b>${post.likes.length}</b></button>
        <button class="circ red${post.dislikes.includes(user) ? ' on' : ''}" data-act="dislike" aria-label="Dislike">&#128078;<b>${post.dislikes.length}</b></button>
        <button class="circ blue${post.saved ? ' on' : ''}" data-act="save">${post.saved ? 'Saved' : 'Save'}</button>
        <button class="circ yellow${commentsOpen ? ' on' : ''}" data-act="comment" aria-expanded="${commentsOpen}">Comment<b>${post.comments.length}</b></button>
        ${owner ? '' : '<button class="circ gray" data-act="repost">Repost</button>'}
      </div>
      ${post.repostedFrom ? '<p class="meta">Reposted</p>' : ''}
      ${commentsOpen ? commentsHtml(post) : ''}
      ${owner ? `<div class="who">
          <p><b>Liked by:</b> ${nameList(post.likes)}</p>
          <p><b>Disliked by:</b> ${nameList(post.dislikes)}</p>
        </div>
        <button class="btn danger" data-act="delete">Delete post</button>` : ''}
    </article>`;
  }

  // Copy a post into one of your groups.
  async function repost(post, posts) {
    const groups = S('groups', []);
    const group = await pick('Repost to which group?', groups.map(label => ({ label })), 'You’re not in any groups yet.');
    if (!group) return;

    posts.unshift({
      id: Date.now(), author: authorOf(post), mine: post.mine, img: post.img, vid: post.vid, transcript: post.transcript, desc: post.desc, tags: post.tags,
      friends: [], groups: [group], likes: [], dislikes: [], comments: [],
      repostedFrom: post.id
    });
    save('posts', posts);

    const saved = getPosts().some(p => p.repostedFrom === post.id && (p.groups || []).includes(group));
    await confirmBox(saved ? 'Reposted to ' + group + '.' : 'Could not repost: browser storage is full.', 'OK');
  }

  // Draws posts into `el` and handles every button on them.
  //   pickPosts   function that returns the posts to show
  //   owner       true on Your page
  //   emptyHtml   what to show when there are no posts
  function showPosts(el, pickPosts, owner, emptyHtml) {
    const openComments = new Set();

    const draw = () => {
      const posts = pickPosts();
      el.innerHTML = posts.length
        ? posts.map(p => postHtml(p, owner, openComments.has(String(p.id)))).join('')
        : emptyHtml;
      loadVideos(el);
    };
    draw();
    
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.classList.contains('cin')) {
        e.target.closest('.cform').querySelector('[data-act="send"]').click();
      }
    });

    el.addEventListener('click', async e => {
      const button = e.target.closest('button[data-act]');
      if (!button) return;

      const posts = getPosts();
      const post = posts.find(p => String(p.id) === button.closest('.pc').dataset.id);
      if (!post) return;

      const action = button.dataset.act;
      const user = me();

      if (action === 'like' || action === 'dislike') {
        const mine = action === 'like' ? 'likes' : 'dislikes';
        const other = action === 'like' ? 'dislikes' : 'likes';
        post[other] = post[other].filter(name => name !== user);
        post[mine] = post[mine].includes(user)
          ? post[mine].filter(name => name !== user)
          : [...post[mine], user];

      } else if (action === 'save') {
        post.saved = !post.saved;

      } else if (action === 'comment') {
        const id = String(post.id);
        if (openComments.has(id)) openComments.delete(id); else openComments.add(id);
        draw();
        const input = el.querySelector(`[data-id="${id}"] .cin`);
        if (input) input.focus();
        return;

      } else if (action === 'send') {
        const input = button.closest('.cform').querySelector('.cin');
        const text = input.value.trim();
        if (!text) return;
        post.comments.push({ by: user, text });

      } else if (action === 'repost') {
        await repost(post, posts);
        return;

      } else if (action === 'delete') {
        const sure = await confirmBox('Are you sure you want to delete this post? This can’t be undone.', 'Yes, delete');
        if (!sure) return;
        const remaining = posts.filter(p => p !== post);
        save('posts', remaining);
        if (post.vid && !remaining.some(p => p.vid === post.vid)) delVideo(post.vid);
        draw();
        return;
      }

      save('posts', posts);
      draw();
    });
  }

  /* ---------- 8. Create a tab or group ---------- */

  // Sets up add-tab.html or create-group.html.
  //   key          'tabs' or 'groups'     (what is saved)
  //   type         'tab' or 'group'       (how members are stored)
  //   addLabel     'Add' or 'Invite'
  //   addedLabel   'Added' or 'Invited'
  function setUpCreatePage({ key, type, addLabel, addedLabel }) {
    const picked = new Set();
    const rowsEl = $('rows');
    const search = $('q');

    function draw() {
      const term = search.value.trim();
      const people = term ? findPeople(term) : suggested();

      let notice = '';
      if (!term) {
        notice = people.length
          ? '<p class="muted">Suggested: people in your groups</p>'
          : '<p class="muted">Search for a username to find people.</p>';
      } else if (!people.length) {
        notice = '<p class="muted">No one found</p>';
      }

      const personRows = people.map(name => `
        <div class="row">
          <span class="icon">icon</span>
          <span class="name">${esc(name)}</span>
          <span class="chip">${followerText(name)}</span>
          <button class="btn${picked.has(name) ? ' on' : ''}" data-n="${esc(name)}">${picked.has(name) ? addedLabel : addLabel}</button>
        </div>`).join('');

      const count = picked.size ? `<p class="muted">${picked.size} selected</p>` : '';
      rowsEl.innerHTML = notice + personRows + count;
    }

    search.addEventListener('input', draw);

    rowsEl.addEventListener('click', e => {
      const button = e.target.closest('button[data-n]');
      if (!button) return;
      const name = button.dataset.n;
      if (picked.has(name)) picked.delete(name); else picked.add(name);
      draw();
    });

    $('make').onclick = () => {
      const name = $('name').value.trim();
      if (!name) return;

      const all = S(key, []);
      if (!all.includes(name)) all.push(name);
      save(key, all);

      const members = S('members', {});
      members[type + ':' + name] = [...picked];
      save('members', members);

      save('current', { type, name });
      location.href = 'main.html';
    };

    draw();
  }

  /* ---------- What pages can use ---------- */

  window.YP = {
    S, save, esc, prefs,
    confirmBox, pick, pickMany,
    followerText, findPeople, suggested, following,
    rows, getPosts, showPosts, tagsOf,
    setUpCreatePage, putVideo
  };
})();