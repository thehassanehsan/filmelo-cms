// Two short levels. Each step: who speaks, what they point at, and one or two plain sentences.
// `at` lists places to point at, best first; a step whose place isn't there is skipped.
const s = (who, path, at, title, text) => ({ who, path, at: [].concat(at || []), title, text });
const T = (n) => `[data-tour="${n}"]`;

const PLACES = {
  feedAdmin: (b) => [
    s('lens', b, '.stories', 'Your brands', 'Each circle is a brand. A coloured ring means there’s something new. Tap one to see its month, like a story.'),
    s('tick', b, ['.ig-post.need', '.ig-end'], 'What needs you', 'Work that needs a yes comes here, one card at a time. Double tap the picture to approve it.'),
    s('tick', b, '.ig-tabs', 'Three views', 'For you is what needs you. Being made shows who is on what. Posted shows what went out.'),
    s('clap', b, T('new'), 'Make something', 'This makes a new task, from any page.'),
    s('lens', `${b}/work`, '.ig-brands a', 'Brand pages', 'Open a brand like a profile: its videos, what it posted, its numbers and its details.'),
    s('ping', b, [T('chat'), T('nav-messages')], 'Messages', 'Write to one person or the whole team. Double tap a message to heart it.'),
    s('ping', b, T('bell'), 'Notifications', 'When something happens, I ring here. A red dot means it’s new.'),
    s('clap', b, T('menu'), 'Everything else', 'Planner, money, reports, settings. Every other page lives in here.'),
    s('clap', b, T('look'), 'Two looks', 'Prefer the other look? Change it here. Your work stays the same.'),
  ],
  feedTeam: (b) => [
    s('lens', b, '.stories', 'Your brands', 'Each circle is a brand you work on. A coloured ring means there’s something new. Tap it like a story.'),
    s('tick', b, ['.ig-post.need', '.ig-end'], 'Your work', 'What you should do next comes here, one card at a time.'),
    s('tick', b, [T('nav-tasks')], 'All your tasks', 'Everything you have, from to do to done.'),
    s('lens', b, T('nav-posted'), 'What went out', 'See every video that was posted, and how many views it got.'),
    s('ping', b, [T('chat'), T('nav-messages')], 'Messages', 'Write to one person or the whole team. Double tap a message to heart it.'),
    s('ping', b, T('bell'), 'Notifications', 'When you get new work or an answer, I ring here.'),
    s('clap', b, T('menu'), 'Everything else', 'Your pay, your day report and your settings are in here.'),
    s('clap', b, T('look'), 'Two looks', 'Prefer the other look? Change it here. Your work stays the same.'),
  ],
  classicAdmin: (b) => [
    s('tick', b, '.needs', 'What needs you', 'One list: what to review, what’s due, what to get ready and what needs a person.'),
    s('clap', b, '.doors', 'Four ways in', 'Posted videos, tasks, brands, or a new task. Most days you only need these.'),
    s('lens', `${b}/work`, ['.brands-kb .kl', '.kl'], 'Work', 'Every brand is a column. Tap a tile to see its videos, cards or posts.'),
    s('tick', `${b}/tasks`, ['.who-board', '.board-page'], 'Tasks', 'Who is on what right now. Press + Task to give someone more.'),
    s('lens', `${b}/posted`, '.whose', 'Posted', 'Pick a brand to see everything it posted, month by month.'),
    s('ping', b, T('bell'), 'Notifications', 'When something happens, I ring here. A red dot means it’s new.'),
    s('clap', b, T('menu'), 'Everything else', 'Planner, chat, money, reports, settings. Every other page lives in here.'),
    s('clap', b, T('look'), 'Two looks', 'Prefer the other look? Change it here. Your work stays the same.'),
  ],
  classicTeam: (b) => [
    s('tick', b, ['.needs', '.hub'], 'Your work', 'What you should do next, and what is due, in one list.'),
    s('clap', b, '.doors', 'Ways in', 'Posted videos, your tasks and your brands. Most days you only need these.'),
    s('lens', `${b}/work`, ['.brands-kb .kl', '.kl'], 'Work', 'Every brand you work on is a column. Tap a tile to see what is inside.'),
    s('tick', `${b}/tasks`, '.board-page', 'Tasks', 'Everything you have, from to do to done.'),
    s('ping', b, T('bell'), 'Notifications', 'When you get new work or an answer, I ring here.'),
    s('clap', b, T('menu'), 'Everything else', 'Chat, your pay, your day report and your settings are in here.'),
    s('clap', b, T('look'), 'Two looks', 'Prefer the other look? Change it here. Your work stays the same.'),
  ],
};

const FLOW = {
  admin: (b, feed) => [
    s('clap', b, T('new'), '1. Start it', 'Press +. Write what the video is, pick the brand, a person and a day.'),
    s('tick', `${b}/tasks`, feed ? ['.ig-tasks .stories', '.ig-tasks'] : ['.who-board', '.board-page'], '2. Someone makes it', 'It shows up under that person. They press Start, and Send when it’s finished.'),
    s('ping', b, feed ? ['.ig-post.k-review', '.ig-post.need', '.ig-tabs'] : ['.needs'], '3. You look at it', 'I ring when it’s ready. Approve it, or send it back with a comment.'),
    s('lens', `${b}/posting`, ['.post-week', '.posting', 'main'], '4. Get it posted', 'On posting day, tick the list: video ready, thumbnail, posted, story. I remind you from Tuesday.'),
    s('lens', `${b}/posted`, feed ? ['.ig-posted'] : ['.whose'], '5. See how it did', 'Once it’s on Instagram it appears here by itself, with its views.'),
  ],
  professional: (b, feed) => [
    s('ping', b, feed ? ['.ig-post.need', '.ig-end'] : ['.needs', '.hub'], '1. You get work', 'I ring when something new is yours. It waits for you here.'),
    s('tick', `${b}/tasks`, feed ? ['.ig-row', '.ig-tasks'] : ['.task-line', '.tcard', '.board-page'], '2. Start, then send', 'Press Start when you begin. Press Send when it’s finished, and it goes to review.'),
    s('lens', `${b}/posting`, ['.post-week', '.posting', 'main'], '3. Posting day', 'This is what goes out this week, and what is still missing.'),
    s('clap', `${b}/earnings`, ['.page .stats-grid', '.page .card', 'main'], '4. You get paid', 'Approved work is added to your pay here, by itself.'),
  ],
};
export const LEVELS = [{ id: 'places', title: 'Where everything is' }, { id: 'flow', title: 'From idea to posted' }];
export const tourSteps = (level, user, feed, base) => level === 'flow' ? (FLOW[user.role] || FLOW.professional)(base, feed) : PLACES[`${feed ? 'feed' : 'classic'}${user.role === 'admin' ? 'Admin' : 'Team'}`](base);
