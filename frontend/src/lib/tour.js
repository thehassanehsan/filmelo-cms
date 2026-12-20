// The tutorial's words: short chapters, one set for each kind of person.
// who: the friend who speaks. path: the page. at: what lights up, best first. then title and one or two plain sentences.
// act: 'tap' (press the lit thing yourself), 'type' (write in it) or 'pick' (choose from it). Chapters marked `practice` run on made-up data.
import { SAMPLE } from './practice.js';

const s = (who, path, at, title, text, more) => ({ who, path, at: [].concat(at || []), title, text, ...more });
const T = (n) => `[data-tour="${n}"]`, tap = { act: 'tap' }, one = { act: 'tap', inner: true };
const menu = { panel: 'menu' }, OPEN = ['.ig-row-main', '.task-line-main', '.who-board .line-main', '.tcard-slot'];

// ── Admin ──
const adminAround = (b, f) => f ? [
  s('clap', b, '.stories', 'This is Home', 'Each circle is a brand. A coloured ring means there’s something new. Tap one to watch its month like a story.'),
  s('tick', b, ['.ig-post.need', '.ig-end'], 'What needs you', 'Videos to approve, late work and coming posts show here, one card at a time.'),
  s('tick', b, '.ig-tabs', 'Three views of Home', 'For you is your list. Being made shows who is on what. Posted shows what went out.'),
  s('lens', b, T('nav-brands'), 'Now go to Brands', 'These buttons take you around, on every page. Press this one.', tap),
  s('lens', `${b}/work`, ['.ig-brands a', '.ig-explore'], 'Every brand', 'Tap a brand to open its page. The bar shows how much of this month is edited.'),
  s('lens', `${b}/work`, '.ig-chips', 'Every work page', 'These buttons open Today, Tasks, Planner, Posting, Trello and the rest. Swipe for more.'),
  s('lens', `${b}/work`, T('nav-posted'), 'Now go to Posted', 'Press it.', tap),
  s('lens', `${b}/posted`, '.ig-posted', 'What went out', 'Every post from Instagram, month by month. Tap a brand on top to see only that one.'),
  s('ping', `${b}/posted`, T('bell'), 'Notifications', 'I ring when a video is ready, someone comments or a post is due. A red dot means it’s new.'),
  s('ping', `${b}/posted`, [T('chat'), T('nav-messages')], 'Messages', 'Press it to see your chats.', tap),
  s('ping', `${b}/messages`, ['.dm aside', '.dm'], 'All your chats', 'Team chat goes to everyone. Below it are one-to-one chats, with clients too. Double tap a message to heart it.'),
  s('clap', `${b}/messages`, T('menu'), 'Now open the menu', 'Press it. Every page lives in here.', tap),
  s('clap', `${b}/messages`, '.menu-feed', 'Work, Team and Admin', 'Three groups. Work is the videos. Team is your people and their pay. Admin is money, reports and settings.', menu),
  s('clap', b, T('look'), 'Two looks', 'Change between Feed and Classic whenever you like. Your work stays the same.'),
] : [
  s('tick', b, '.needs', 'This is Home', 'One list of what needs you: what to review, what’s due, what to get ready and what needs a person.'),
  s('clap', b, '.doors', 'Four shortcuts', 'Posted videos, tasks, brands, or a new task. Most days these are enough.'),
  s('lens', b, T('nav-work'), 'Now go to Work', 'These tabs take you around, on every page. Press Work.', tap),
  s('lens', `${b}/work`, ['.brands-kb .kl', '.kb-page'], 'Every brand is a column', 'Tap a tile to see its videos, cards or posts. Swipe sideways for the next brand.'),
  s('lens', `${b}/work`, '.work-links', 'Every work page', 'These open Tasks, Trello, Posting, Posted and the rest. Press More to see all of them.'),
  s('tick', `${b}/work`, T('nav-team'), 'Now go to Team', 'Press it.', tap),
  s('tick', `${b}/crew`, ['.kinds', '.world'], 'Your people', 'Who is on what, who needs work, a map of everyone, and under More the chat, reports and pay.'),
  s('clap', `${b}/crew`, T('nav-admin'), 'Now go to Admin', 'Press it.', tap),
  s('clap', `${b}/control`, ['.kinds', '.world'], 'Running things', 'Due dates, what to review, clients and money. Invoices, reports and settings are under More.'),
  s('ping', `${b}/control`, T('bell'), 'Notifications', 'I ring when a video is ready, someone comments or a post is due. A dot means it’s new.'),
  s('clap', `${b}/control`, T('menu'), 'The whole menu', 'Press it to see every page at once.', tap),
  s('clap', `${b}/control`, '.sheet .menu-world', 'Open a group', 'Work, Team and Admin open to show their pages.', menu),
  s('clap', b, T('look'), 'Two looks', 'Change between Classic and Feed whenever you like. Your work stays the same.'),
];

const adminMake = (b, f) => [
  s('clap', b, T('new'), 'Start a new task', 'One task is one video. This is practice, so nothing is saved. Press the button.', tap),
  s('clap', b, '.task-title-input', 'Name the video', 'Write what it is, like “Winter menu reel”.', { act: 'type', value: 'Winter menu reel', panel: 'create' }),
  s('tick', b, '.task-new .picks[aria-label="Who"]', 'Who makes it?', 'Tap a person. They get a notification when you save.', { ...one, panel: 'create' }),
  s('tick', b, '.task-new .picks[aria-label="When"]', 'When is it due?', 'Tap a day. It turns red for you both if it gets late.', { ...one, panel: 'create' }),
  s('lens', b, '.task-new .picks[aria-label="For"]', 'Which brand?', 'Tap the brand. The video joins that brand’s project for this month.', { ...one, panel: 'create' }),
  s('clap', b, '.task-new .task-more', 'Anything else', 'More has details, links, pay and Urgent. You can skip it.', { panel: 'create' }),
  s('clap', b, '.task-save', 'Save it', 'Press it and the task goes to that person.', { ...tap, panel: 'create' }),
  s('tick', `${b}/tasks`, f ? ['.ig-tasks'] : ['.who-board', '.board-page'], 'Here it is', f ? 'Tasks shows all work. Tap a person’s circle to see only theirs. The tabs are the four stages.' : 'Tasks shows who is on what. By stage, on top, shows the same work in four stages.', { world: { task: 'todo', id: 'p-new', maya: true } }),
  s('tick', `${b}/tasks`, OPEN, 'Open it', 'Press the task.', tap),
  s('tick', `${b}/tasks`, '.stagebar', 'The four stages', 'To do, Underway, Review, Completed. Press any of them to move the video there.', { task: 'p-new' }),
  s('tick', `${b}/tasks`, '.task-rows', 'Change anything', 'Press a row to change the person, the day, the brand or the pay. It saves by itself.', { task: 'p-new' }),
  s('ping', `${b}/tasks`, '.task-talk', 'Talk about it here', 'Write a comment and the editor gets it. Better than a chat, because it stays with the video.', { task: 'p-new' }),
  s('tick', `${b}/tasks`, '.task-more', 'More', 'Details, notes, the Trello card, a focus timer, and delete.', { task: 'p-new' }),
];

const adminFinish = (b, f) => [
  s('ping', b, f ? ['.ig-post.k-review', '.ig-home'] : ['.needs'], 'A video is ready', 'When an editor presses Send for review, I ring and it lands here. This one is practice.', { world: { task: 'review', maya: true, file: true } }),
  s('lens', `${b}/deliverables`, '.deliverable-card', 'Watch it in Files', 'Finished videos are kept in Files, in the menu under Work. They play right here, from Google Drive.', { world: { task: 'review', maya: true, file: true } }),
  s('lens', `${b}/deliverables`, '.deliverable-card .btn-secondary', 'Open it', 'Press it.', tap),
  s('lens', `${b}/deliverables`, ['.modal .remark', '.modal textarea'], 'Want a change?', 'Write it here. The client can read and write remarks too, so you see what they think.'),
  s('tick', `${b}/tasks`, OPEN, 'Back to the task', 'Now decide. Press the task to open it.', { ...tap, world: { task: 'review', maya: true, file: true } }),
  s('tick', `${b}/tasks`, '.task-next .btn-secondary', 'Not good yet?', 'Needs changes sends it back to the editor. It returns to you when it’s fixed.', { task: 'p-task' }),
  s('tick', `${b}/tasks`, '.task-next .btn-primary', 'Happy with it?', 'Press Approve.', { ...tap, task: 'p-task', world: { task: 'review', maya: true } }),
  s('clap', `${b}/tasks`, '.stagebar', 'That video is finished', 'It moves to Completed, the brand’s bar grows, and the editor’s pay goes up.', { task: 'p-task', world: { task: 'done', maya: true } }),
  s('ping', `${b}/posting`, ['.post-week .post', '.posting'], 'Get it posted', 'Posting shows what goes out each day. I remind you from three days before.'),
  s('ping', `${b}/posting`, ['.post-week .post .post-top'], 'Open the checklist', 'Press the post.', tap),
  s('ping', `${b}/posting`, ['.post-week .checks'], 'Tick as you go', 'Post is live, thumbnail, story, collaboration. Everyone sees who ticked what.'),
  s('lens', `${b}/posted`, f ? '.ig-posted' : '.whose', 'See how it did', 'Once it’s on Instagram it shows in Posted by itself, with its views and likes.'),
];

const adminViews = (b, f) => [
  ...(f ? [
    s('lens', `${b}/work`, ['.ig-brands a', '.ig-explore'], '1. By brand', 'Press a brand to open its page.', tap),
    s('lens', null, '.ig-who', 'A brand’s page', 'How many videos are edited, posted, and how many followers it has.'),
    s('lens', null, '.ig-own', 'Do things here', 'New video adds one to this brand. Edit brand changes its name, contact and posting days.'),
    s('lens', null, '.highlights', 'More about the brand', 'Its Trello cards, numbers, ads, files and details.'),
    s('lens', null, '.ig-tabs.icons', 'Views of one brand', 'Videos being made, what it posted, and its posting days.'),
  ] : [
    s('lens', `${b}/work`, ['.brands-kb .kl header a'], '1. By brand', 'Press a brand’s name to open its page.', tap),
    s('lens', null, ['.kinds', '.brand-page'], 'A brand’s page', 'Press a tile to see its videos, posting days, posts, cards, numbers, ads, files or details.'),
  ]),
  s('tick', `${b}/tasks`, f ? ['.ig-tasks .stories', '.ig-tasks'] : ['.task-top'], '2. By person', f ? 'Tasks, with one circle for each person. The number is how many they have open.' : 'Tasks opens by person. Press By stage to see To do, Underway, Review and Completed.'),
  s('tick', `${b}/planner`, ['.day-strip', '.planner-page'], '3. By day', 'The Planner is a week. Drag a task onto a day to plan it. Mine or Team picks whose.'),
  s('ping', `${b}/posting`, ['.posting-head', '.posting'], '4. By posting day', 'What goes out this week, and what is still missing. Checklist lets you change the steps.'),
  s('lens', `${b}/trello`, ['.kb-top'], '5. Trello', 'Your Trello board, inside Filmelo. Active shows current clients, All shows everyone.'),
  s('lens', `${b}/trello`, ['.kb .kl', '.kb-page'], 'A list for each client', 'Drag a card to move it. Press a card for its videos, checklist, colour, flag and notes.'),
  s('lens', `${b}/trello`, ['.kb .add-card-btn', '.kb .add-card', '.kb-page'], 'Add a card', 'Write its name and it joins that client. Its videos become tasks, so both always match.'),
  s('lens', `${b}/posted`, f ? '.ig-posted' : '.whose', '6. What went out', 'Posted has every Instagram post, by brand and month.'),
  s('clap', `${b}/today`, '.today', '7. Just today', 'Your own day: what to do now, and a focus timer.'),
];

const adminRun = (b) => [
  s('tick', `${b}/crew`, ['.kinds'], 'Your team', 'People shows who is on what. Needs a person shows work nobody has yet.'),
  s('tick', `${b}/crew`, ['.panel .line', '.world'], 'One person', 'Open someone to see their tasks, choose which brands they can open, and set a flat rate for each task.'),
  s('clap', `${b}/team`, ['.page-header .btn-primary', '.page-header'], 'Add people', 'Logins is where you add an editor or a client. They get their own portal, with only their own work.'),
  s('clap', `${b}/clients`, ['.page-header .btn-primary', '.page-header'], 'Add a client', 'Their contact, brand colour and login. A new client gets a brand page by itself.'),
  s('clap', `${b}/earnings`, ['.page .card', '.page-header'], 'Team pay', 'What everyone has earned from approved tasks, and what you still owe.'),
  s('clap', `${b}/invoices`, ['.page-header .btn-primary', '.page-header'], 'Invoices', 'Make one and mark it paid. Clients see the status, never the amount.'),
  s('tick', `${b}/reports`, ['.page-header .btn-primary', '.page-header'], 'Reports', 'Write a report for a client. They see it once you publish it.'),
  s('ping', `${b}/settings`, ['.switch-row', '.page .card'], 'Settings', 'Turn on phone notifications here, so I can reach you. Your name and password are below.'),
];

// ── Editors and the rest of the team ──
const teamAround = (b, f) => f ? [
  s('clap', b, '.stories', 'This is Home', 'Each circle is a brand you work on. A coloured ring means there’s something new. Tap it like a story.'),
  s('tick', b, '.ig-tabs', 'Three views of Home', 'For you is your work. Being made is what you’ve started. Posted is what went out.'),
  s('tick', b, T('nav-tasks'), 'Now go to Tasks', 'These buttons take you around, on every page. Press this one.', tap),
  s('tick', `${b}/tasks`, '.ig-tabs', 'Everything you have', 'To do, Underway, Review and Completed. Tap one to see what’s in it.'),
  s('lens', `${b}/tasks`, T('nav-brands'), 'Now go to Brands', 'Press it.', tap),
  s('lens', `${b}/work`, '.ig-chips', 'Every work page', 'Today, Planner, Posting, Projects, Files, Trello and Drive. Swipe for more.'),
  s('lens', `${b}/work`, T('nav-posted'), 'Now go to Posted', 'Press it.', tap),
  s('lens', `${b}/posted`, '.ig-posted', 'What went out', 'Posts from your brands, month by month, with their views.'),
  s('ping', `${b}/posted`, T('bell'), 'Notifications', 'I ring when you get new work, an answer, or changes. A red dot means it’s new.'),
  s('ping', `${b}/posted`, [T('chat'), T('nav-messages')], 'Messages', 'Press it to see your chats.', tap),
  s('ping', `${b}/messages`, ['.dm aside', '.dm'], 'All your chats', 'Team chat goes to everyone. Below it are one-to-one chats.'),
  s('clap', `${b}/messages`, T('menu'), 'Now open the menu', 'Press it. Every page lives in here.', tap),
  s('clap', `${b}/messages`, '.menu-feed', 'Work and Team', 'Work is the videos. Team has your day report, your pay and your settings.', menu),
  s('clap', b, T('look'), 'Two looks', 'Change between Feed and Classic whenever you like. Your work stays the same.'),
] : [
  s('tick', b, ['.needs', '.hub'], 'This is Home', 'What to do today, what’s next, and which posts are coming.'),
  s('clap', b, '.doors', 'Four shortcuts', 'Your tasks, posted videos, your brands and your team page.'),
  s('lens', b, T('nav-work'), 'Now go to Work', 'These tabs take you around, on every page. Press Work.', tap),
  s('lens', `${b}/work`, '.work-links', 'Every work page', 'Tasks, Trello, Posting and Posted are here. Press More for Planner, Files, Projects and Drive.'),
  s('tick', `${b}/work`, T('nav-team'), 'Now go to Team', 'Press it.', tap),
  s('tick', `${b}/crew`, ['.kinds', '.world'], 'Your own page', 'Your tasks, your brands and what you finished. More has the chat, your day report and your pay.'),
  s('ping', `${b}/crew`, T('nav-chat'), 'Now go to Chat', 'Press it.', tap),
  s('ping', `${b}/teamchat`, ['.chat-shell'], 'Team chat', 'Everyone in the team reads this. One-to-one chats are under Messages, in the menu.'),
  s('ping', `${b}/teamchat`, T('bell'), 'Notifications', 'I ring when you get new work, an answer, or changes. A dot means it’s new.'),
  s('clap', `${b}/teamchat`, T('menu'), 'The whole menu', 'Press it to see every page at once.', tap),
  s('clap', `${b}/teamchat`, '.sheet .menu-world', 'Open a group', 'Work and Team open to show their pages.', menu),
  s('clap', b, T('look'), 'Two looks', 'Change between Classic and Feed whenever you like. Your work stays the same.'),
];

const teamTask = (b, f) => [
  s('ping', b, f ? ['.ig-post.need'] : ['.needs'], 'You got a task', 'New work lands here, and I ring. This one is practice, so press anything you like. Nothing is saved.', { world: { task: 'todo', file: false } }),
  s('tick', `${b}/tasks`, f ? '.ig-tabs' : ['.stages', '.lists', '.board-page'], 'It’s in Tasks too', 'Every task moves through four stages: To do, Underway, Review, Completed.', { world: { task: 'todo' } }),
  s('tick', `${b}/tasks`, OPEN, 'Open it', 'Press the task.', { ...tap, world: { task: 'todo' } }),
  s('tick', `${b}/tasks`, '.task-rows', 'What you need to know', 'The day it’s due, which brand it’s for, and what you earn.', { task: 'p-task' }),
  s('tick', `${b}/tasks`, '.task-text', 'What to make', 'Details and links from your admin are here. Read them before you start.', { task: 'p-task' }),
  s('clap', `${b}/tasks`, '.task-next .btn-primary', 'Start working', 'Press Start, so everyone knows you’re on it.', { ...tap, task: 'p-task', world: { task: 'todo' } }),
  s('tick', `${b}/tasks`, '.stagebar', 'Now it’s Underway', 'You can also press a stage yourself, to move forward or back.', { task: 'p-task', world: { task: 'in_progress' } }),
  s('ping', `${b}/tasks`, '.task-talk .form-input', 'Got a question?', 'Write it here, and your admin gets a notification.', { act: 'type', value: 'Which logo should I use?', task: 'p-task' }),
  s('ping', `${b}/tasks`, '.task-talk .edit-save', 'Send it', 'Press Send.', { ...tap, task: 'p-task' }),
  s('ping', `${b}/tasks`, ['.task-said', '.task-talk'], 'It stays with the video', 'Answers show here too, so you never have to look for them in a chat.', { task: 'p-task' }),
  s('clap', `${b}/tasks`, '.task-more', 'More', 'A focus timer, and the video’s Trello card.', { task: 'p-task' }),
];

const teamHand = (b) => [
  s('lens', `${b}/deliverables`, '.page-header', 'Where videos go', 'Your finished video lives in Google Drive. Files shows it inside Filmelo, so nobody needs to hunt for a link.', { world: { task: 'in_progress', file: false } }),
  s('lens', `${b}/deliverables`, T('upload'), 'Add your video', 'Press Upload.', tap),
  s('lens', `${b}/deliverables`, T('file-title'), 'Name it', 'Use the same name as the task.', { act: 'type', value: 'Winter menu reel' }),
  s('lens', `${b}/deliverables`, T('file-client'), 'Choose the client', 'That client can see it as soon as you save.', { act: 'pick' }),
  s('lens', `${b}/deliverables`, T('file-link'), 'Paste the Drive link', 'In Google Drive press Share, choose “Anyone with the link”, then Copy link. Paste it here.', { act: 'type', value: SAMPLE, help: 'Paste one for me' }),
  s('lens', `${b}/deliverables`, T('file-status'), 'Which version is it?', 'Draft is the first try. Revision is a changed one. Final is finished.'),
  s('lens', `${b}/deliverables`, T('file-save'), 'Save it', 'Press it. The client gets a notification that it’s ready.', tap),
  s('clap', `${b}/deliverables`, '.deliverable-card', 'It plays right here', 'You, your admin and the client can all watch it without leaving Filmelo.', { world: { task: 'in_progress', file: true } }),
  s('lens', `${b}/deliverables`, '.deliverable-card .btn-secondary', 'See what they think', 'Press it.', tap),
  s('ping', `${b}/deliverables`, ['.modal .remark', '.modal textarea'], 'Remarks', 'The client and your admin write here. Answer in the same place.'),
  s('lens', `${b}/deliverables`, '.deliverable-card [title="Edit"]', 'Made a new version?', 'Press the pencil, paste the new link, choose Revision and raise the number. Don’t upload it twice.', { world: { file: true } }),
  s('tick', `${b}/tasks`, OPEN, 'Back to the task', 'The video is in. Now hand in the task. Press it.', { ...tap, world: { task: 'in_progress' } }),
  s('tick', `${b}/tasks`, '.task-next .btn-primary', 'Send it for review', 'Press it, and your admin gets a notification.', { ...tap, task: 'p-task', world: { task: 'in_progress' } }),
  s('tick', `${b}/tasks`, ['.task-wait', '.stagebar'], 'Now you wait', 'If something needs changing it goes back to Underway, with a comment.', { task: 'p-task', world: { task: 'review' } }),
  s('clap', `${b}/tasks`, '.stagebar', 'Approved!', 'It moves to Completed, and the video is ready to be posted.', { task: 'p-task', world: { task: 'done' } }),
  s('clap', `${b}/earnings`, ['.page .stats-grid', '.page .card'], 'And you get paid', 'Approved work lands in My pay. On time pays in full, each late day pays less.', { world: { task: 'done' } }),
];

const teamViews = (b, f) => [
  s('lens', `${b}/work`, f ? '.ig-brands a' : '.brands-kb .kl header a', '1. By brand', 'Press the brand to open its page. This one is practice.', { ...tap, world: { task: 'in_progress', file: true } }),
  s('lens', `${b}/brands/p-brand`, f ? '.ig-tabs.icons' : ['.kinds', '.brand-page'], 'A brand’s page', f ? 'Videos being made, what it posted, and its posting days. The circles above have more.' : 'Press a tile to see its videos, posting days, posts, cards and details.'),
  s('tick', `${b}/tasks`, f ? '.ig-tasks' : '.board-page', '2. By stage', 'Tasks: everything of yours, from To do to Completed.'),
  s('tick', `${b}/planner`, ['.day-strip', '.planner-page'], '3. By day', 'The Planner is your week. Drag a task onto the day you want to do it.'),
  s('clap', `${b}/today`, '.today', '4. Just today', 'What to do now, in order, with a focus timer.'),
  s('ping', `${b}/posting`, ['.post-week .post', '.posting'], '5. By posting day', 'What goes out this week. Press a post for its checklist.'),
  s('lens', `${b}/trello`, ['.kb .kl', '.kb-page'], '6. Trello', 'The cards of your brands. Press one for its videos, checklist and notes.'),
  s('lens', `${b}/posted`, f ? '.ig-posted' : '.whose', '7. What went out', 'Every post of your brands, with its views.'),
];

const teamDay = (b) => [
  s('tick', `${b}/dailyreports`, ['.page-header .btn-primary', '.page-header'], 'Tell us about your day', 'At the end of the day, press this and write what you did. One report a day.'),
  s('clap', `${b}/earnings`, ['.page .stats-grid', '.page-header'], 'My pay', 'What you’ve earned, what’s still open, and how many tasks you’ve finished.'),
  s('lens', `${b}/drive`, ['.page-header', '.page'], 'Drive', 'Shared folders and links from Google Drive, kept in one place.'),
  s('ping', `${b}/settings`, ['.switch-row', '.page .card'], 'Settings', 'Turn on phone notifications here, so I can reach you. Your name and password are below.'),
];

// ── Clients ──
const clientAround = (b) => [
  s('clap', b, ['.hero', '.page'], 'Welcome', 'This is your own portal. Everything we make for you is here, and only you can see it.'),
  s('clap', b, '.grid-2', 'At a glance', 'Your projects and how far they are, and your newest reports.'),
  s('tick', b, T('nav-projects'), 'Now go to Projects', 'These tabs take you around, on every page. Press this one.', tap),
  s('tick', `${b}/projects`, ['.page .card', '.page-header'], 'Your projects', 'What we’re working on, and when it’s due.'),
  s('lens', `${b}/projects`, T('nav-files'), 'Now go to Files', 'Press it.', tap),
  s('lens', `${b}/deliverables`, ['.page-header'], 'Your videos', 'Every video we make for you shows here, ready to watch.'),
  s('tick', `${b}/deliverables`, T('nav-reports'), 'Now go to Reports', 'Press it.', tap),
  s('tick', `${b}/reports`, ['.page-header'], 'How it’s going', 'Your reports, with what we did and how it performed.'),
  s('ping', `${b}/reports`, T('nav-messages'), 'Now go to Messages', 'Press it.', tap),
  s('ping', `${b}/messages`, ['.msg-layout > .card', '.chat-shell'], 'Talk to us', 'Choose a person and write. They get a notification straight away.'),
  s('ping', `${b}/messages`, T('bell'), 'Notifications', 'I ring when a new video is ready or someone answers you. A dot means it’s new.'),
  s('clap', `${b}/messages`, T('menu'), 'Everything else', 'Invoices and settings are in the menu. Press it.', tap),
  s('clap', `${b}/messages`, '.sheet .menu-links', 'Every page', 'You can change your password in Settings, and put Filmelo on your phone with Get the app.', menu),
];
const clientWatch = (b) => [
  s('lens', `${b}/deliverables`, '.deliverable-card', 'A video for you', 'New videos land here and I tell you. This one is practice, so nothing you press is sent.', { world: { file: true } }),
  s('lens', `${b}/deliverables`, '.deliverable-card .badge', 'How finished is it?', 'Draft is a first version. Revision is a changed one. Final is done.', { world: { file: true } }),
  s('lens', `${b}/deliverables`, '.deliverable-card .btn-secondary', 'Open it', 'Press it.', tap),
  s('lens', `${b}/deliverables`, '.practice-frame', 'Watch it here', 'It plays right on this page. Nothing to download.'),
  s('ping', `${b}/deliverables`, '.modal textarea', 'Say what you think', 'Love it, or want a change? Write it in your own words.', { act: 'type', value: 'Love it! Can the logo be a bit bigger?' }),
  s('ping', `${b}/deliverables`, '.modal .modal-body .btn-primary', 'Send it', 'Press Send.', tap),
  s('ping', `${b}/deliverables`, ['.modal .remark'], 'We have it', 'The editor gets a notification. The new version shows up here as a Revision.'),
];

const LEVELS = {
  admin: [
    { id: 'around', title: 'Find your way around', note: 'Every tab, and what’s in it', min: 2, steps: adminAround },
    { id: 'make', title: 'Make a task', note: 'Try it: name it, give it, save it', min: 2, steps: adminMake, practice: true },
    { id: 'finish', title: 'Review and finish a video', note: 'Try it: watch, approve, post', min: 2, steps: adminFinish, practice: true },
    { id: 'views', title: 'Every way to see the work', note: 'Brand, person, day, posting, Trello', min: 2, steps: adminViews },
    { id: 'run', title: 'Team, clients and money', note: 'People, logins, pay, invoices', min: 1, steps: adminRun },
  ],
  professional: [
    { id: 'around', title: 'Find your way around', note: 'Every tab, and what’s in it', min: 2, steps: teamAround },
    { id: 'task', title: 'Do your first task', note: 'Try it: open, start, ask', min: 1, steps: teamTask, practice: true },
    { id: 'hand', title: 'Hand in a finished video', note: 'Try it: add the Drive link, send it', min: 2, steps: teamHand, practice: true },
    { id: 'views', title: 'Every way to see your work', note: 'Brand, stage, day, posting, Trello', min: 1, steps: teamViews, practice: true },
    { id: 'day', title: 'Your day and your pay', note: 'Reports, pay, settings', min: 1, steps: teamDay },
  ],
  client: [
    { id: 'around', title: 'Find your way around', note: 'Every tab, and what’s in it', min: 1, steps: clientAround },
    { id: 'watch', title: 'Watch a video and answer', note: 'Try it: watch, write, send', min: 1, steps: clientWatch, practice: true },
  ],
};
export const levelsFor = (user) => LEVELS[user.role] || LEVELS.professional;
export const PORTAL = { admin: 'Admin tutorial', professional: 'Editor and team tutorial', client: 'Client tutorial' };
