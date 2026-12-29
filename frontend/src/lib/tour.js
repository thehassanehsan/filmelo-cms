// The tutorial's words: short chapters, one set for each kind of person.
// who: the friend who speaks. path: the page. at: what lights up, best first. then title and one or two plain sentences.
// act: 'tap' (press the lit thing yourself), 'type' (write in it) or 'pick' (choose from it). Chapters marked `practice` run on made-up data.
import { SAMPLE } from './practice.js';

const s = (who, path, at, title, text, more) => ({ who, path, at: [].concat(at || []), title, text, ...more });
const T = (n) => `[data-tour="${n}"]`, tap = { act: 'tap' }, one = { act: 'tap', inner: true };
const OPEN = ['.ig-row-main', '.task-line-main', '.who-board .line-main', '.tcard-slot'], phone = () => innerWidth < 769;
// The places that aren't in a phone's bar: behind your picture there, in the side menu on a computer
const others = (path, words) => phone() ? [
  s('clap', path, T('menu'), 'Everything else', 'Press it to see the other places.', tap),
  s('clap', path, '.menu-places', 'One place for each thing', words, { panel: 'menu' }),
] : [s('clap', path, ['.ig-side', '.rail-items'], 'One place for each thing', words, { whole: true })];
const last = (b) => [s('clap', b, T('look'), 'Two looks', 'Change between Feed and Classic whenever you like. Everything stays in the same place.')];

// ── Admin ──
const adminAround = (b, f) => [
  s('tick', b, f ? ['.ig-post.need', '.ig-end'] : '.needs', 'This is Home', 'Your tasks, in the order to do them. Press a line and the work opens under it.'),
  s('lens', b, f ? '.stories' : '.month-box', 'How each brand is doing', f ? 'Each circle is a brand. A coloured ring means there’s something new. Tap one to watch its month.' : 'Each row is a brand. The numbers are how many videos are at each step. Press a row to see which.'),
  s('lens', b, T('nav-brands'), 'Now go to Brands', 'These buttons take you around, from every page. Press this one.', tap),
  s('lens', `${b}/work`, f ? ['.ig-brands a', '.ig-explore'] : ['.bcards .bcard', '.kb-page'], 'All your brands', 'Each card says how its videos are going and when it posts next. Press the name for everything else.'),
  s('clap', `${b}/work`, T('views'), 'Tabs', 'The same thing, seen another way. Here: all brands, the board with every video, a map, and client contacts.'),
  s('tick', `${b}/work`, T('nav-tasks'), 'Now go to Tasks', 'Press it.', tap),
  s('tick', `${b}/tasks`, f ? '.ig-tasks' : ['.who-board', '.board-page'], 'All the work', 'Every task lives here, and who has it. If you’re looking for a task, come here.'),
  s('ping', `${b}/tasks`, T('nav-posts'), 'Now go to Posts', 'Press it.', tap),
  s('ping', `${b}/posting`, T('views'), 'Coming and Posted', 'Coming is what still has to go out. Posted is what’s on Instagram already.'),
  ...others(`${b}/posting`, 'Files has finished videos. Then your Team, Messages, Money, Reports and Settings.'),
  s('ping', b, T('bell'), 'Notifications', 'I ring when a video is ready, someone comments or a post is due. A red dot means it’s new.'),
  ...last(b),
];

const adminMake = (b, f) => [
  s('clap', b, T('new'), 'Add something new', 'A task, a project or a brand: they all start here. This is practice, so nothing is saved. Press the button.', tap),
  s('clap', b, '.task-title-input', 'Name the video', 'Write what it is, like “Winter menu reel”.', { act: 'type', value: 'Winter menu reel', panel: 'create' }),
  s('tick', b, '.task-new .picks[aria-label="Who"]', 'Who makes it?', 'Tap a person. They get a notification when you save.', { ...one, panel: 'create' }),
  s('tick', b, '.task-new .picks[aria-label="When"]', 'When is it due?', 'Tap a day. It turns red for you both if it gets late.', { ...one, panel: 'create' }),
  s('lens', b, '.task-new .picks[aria-label="For"]', 'Which brand?', 'Tap the brand. The video joins that brand’s project for this month.', { ...one, panel: 'create' }),
  s('clap', b, '.task-new .task-more', 'Anything else', 'More has details, links, pay and Urgent. You can skip it.', { panel: 'create' }),
  s('clap', b, '.task-save', 'Save it', 'Press it and the task goes to that person.', { ...tap, panel: 'create' }),
  s('tick', `${b}/tasks`, f ? ['.ig-tasks'] : ['.who-board', '.board-page'], 'Here it is', f ? 'Tasks shows all work. Tap a person’s circle to see only theirs. The tabs are the stages.' : 'Tasks shows who is on what. The By stage tab shows the same work stage by stage.', { world: { task: 'todo', id: 'p-new', maya: true } }),
  s('tick', `${b}/tasks`, OPEN, 'Open it', 'Press the task.', tap),
  s('tick', `${b}/tasks`, '.stagebar', 'The stages', 'From To do, through Shot and Uploaded for the filming, to Posted. Press any of them to move the video there.', { task: 'p-new' }),
  s('tick', `${b}/tasks`, '.task-rows', 'Change anything', 'Press a row to change the person, the day, the brand or the pay. It saves by itself.', { task: 'p-new' }),
  s('ping', `${b}/tasks`, '.task-talk', 'Talk about it here', 'Write a comment and the editor gets it. Type @ and a name to call anyone else over. They get a notification.', { task: 'p-new' }),
  s('tick', `${b}/tasks`, '.task-more', 'More', 'Details, notes, its card on the board, a focus timer, and delete.', { task: 'p-new' }),
];

const adminFinish = (b, f) => [
  s('ping', b, f ? ['.ig-post.k-review', '.ig-home'] : ['.needs'], 'A video is ready', 'When an editor presses Send for review, I ring and it lands here. This one is practice.', { world: { task: 'review', maya: true, file: true } }),
  s('tick', `${b}/tasks`, OPEN, 'Open it', 'Press the task.', { ...tap, world: { task: 'review', maya: true, link: true, file: true } }),
  s('lens', `${b}/tasks`, '.task-video', 'Watch it right here', 'The editor pasted the Google Drive link, so the video plays on its own card.', { task: 'p-task', world: { task: 'review', maya: true, link: true } }),
  s('ping', `${b}/tasks`, '.task-talk', 'Want a change?', 'Write what to change here. The editor gets it straight away.', { task: 'p-task' }),
  s('tick', `${b}/tasks`, '.task-next .btn-secondary', 'Not good yet?', 'Needs changes sends it back to the editor. It returns to you when it’s fixed.', { task: 'p-task' }),
  s('tick', `${b}/tasks`, '.task-next .btn-primary', 'Happy with it?', 'Press Approve.', { ...tap, task: 'p-task', world: { task: 'review', maya: true, link: true } }),
  s('clap', `${b}/tasks`, '.stagebar', 'That video is finished', 'It moves to Completed, the brand’s bar grows, and the editor’s pay goes up.', { task: 'p-task', world: { task: 'done', maya: true, link: true } }),
  s('lens', `${b}/tasks`, '[data-row="Client"]', 'Show it to the client', 'You choose which client sees it. Press this row, then the client. To choose for a whole project at once, open its card.', { task: 'p-task', world: { task: 'done', maya: true, link: true } }),
  s('clap', `${b}/tasks`, '[data-row="Posted"]', 'Which post was it?', 'Once it’s out, link the video to its Instagram post here. It gets ticked on its card, on the calendar and under Posted.', { task: 'p-task' }),
  s('lens', `${b}/deliverables`, '.deliverable-card', 'It’s in Files too', 'Every completed video with a link lands in Files by itself.', { world: { task: 'done', maya: true, link: true, file: true } }),
  s('lens', `${b}/shoots`, ['.cal', '.shoots'], 'Shooting days', 'A calendar of every shoot. Press a day, then Add a shoot.'),
  s('lens', `${b}/shoots`, '.shoot-card', 'A shoot', 'It holds the videos for that day. Press it. This one is practice.', tap),
  s('clap', `${b}/shoots`, '.tick-shot', 'Mark it shot', 'Press Shot once it’s filmed, and Uploaded once the footage is in. The same video moves on the brand’s board too.', tap),
  s('lens', `${b}/shoots`, ['.sv-on', '.shoot-videos'], 'One video, two places', 'This line shows which project the video is on. Press it to choose another.'),
  s('ping', `${b}/posting`, ['.post-week .post', '.posting'], 'Get it posted', 'Posts shows who goes out each day. Press Mark posted once a post is live, and say which video it was.'),
  s('ping', `${b}/posting`, ['.post-week .post .post-top'], 'See the extras', 'Press the brand.', tap),
  s('ping', `${b}/posting`, ['.post-week .checks'], 'The extras', 'Thumbnail, story, collaboration. They’re reminders. The post counts without them.'),
  s('lens', `${b}/posted`, f ? '.ig-posted' : '.whose', 'See how it did', 'Once it’s on Instagram it shows under Posted by itself, with its views and likes.'),
];

// The tabs, one after another: the same for admins and editors, with a few extras for admins
const tabsOf = (b, f, admin) => [
  admin ? s('lens', `${b}/work`, T('view-board'), 'The board', 'Press Board.', tap) : s('lens', b, T('nav-board'), 'The board', 'Press Board.', tap),
  s('lens', `${b}/trello`, ['.kb .kl', '.kb-page'], 'Every brand’s work', admin ? 'One list for each brand, with its projects and their videos. The whole team sees it and takes videos from it. Drag a card to move it, or press it to change anything.' : 'One list for each brand: its videos, who has them, and which are free. Press Take it on a free one.'),
  ...(admin ? [s('lens', `${b}/trello`, ['.kb .add-card-btn', '.kb-page'], 'Add a project', 'Press New project under a brand, and write its videos and static posts. They land here, free to take.')] : []),
  s('tick', `${b}/tasks`, f && admin ? ['.ig-tasks .stories', '.ig-tasks'] : admin ? ['.who-board', '.board-page'] : '.board-page', admin ? 'Tasks, by person' : 'My tasks, by brand', admin ? f ? 'One circle for each person. The number is how many tasks they have. The tabs below are the stages.' : 'One person under another: what they’re on, what’s in review, what’s next. Press + Task to give someone more.' : 'What you still have to make for each brand. List and By stage show the same work another way.'),
  ...(admin && !f ? [s('tick', `${b}/tasks`, T('view-by-stage'), 'Tasks, by stage', 'Press By stage.', tap), s('tick', null, '.board-page', 'Stage by stage', 'Drag a task to the next stage, or press it to open it. Press a name on top to see only their work.')] : []),
  s('tick', `${b}/tasks`, T('view-week'), 'Tasks, by day', 'Press Week.', tap),
  s('tick', `${b}/planner`, ['.wk .is-today', '.planner-page'], 'Your week', 'Today is on top, then each day under it. Choose a day for a task, or drag it there.'),
  s('ping', `${b}/posting`, ['.post-days', '.posting'], 'Posts that are coming', 'Press a day. The number is how many brands are posted, out of all that post that day.'),
  s('ping', `${b}/posting`, T('view-posted'), 'Posts that went out', 'Press Posted.', tap),
  s('lens', `${b}/posted`, f ? '.ig-posted' : '.whose', 'On Instagram', 'Every post by brand and month, with its views.'),
];
const adminViews = (b, f) => [
  s('lens', `${b}/work`, f ? ['.ig-brands a', '.ig-explore'] : ['.bcard-top'], 'One brand', f ? 'Press a brand to open its page.' : 'Press a brand’s name to open its page.', tap),
  ...(f ? [
    s('lens', null, '.ig-who', 'A brand’s page', 'How many videos are edited and posted, and how many followers it has.'),
    s('lens', null, '.ig-own', 'Change things here', 'Add a video or a whole project to this brand. Edit brand changes its name, contact and posting days.'),
    s('lens', null, '.ig-tabs.icons', 'Videos, static posts and Posts', 'What’s being made, and what is coming or already out. The circles above have the rest.'),
  ] : [s('lens', null, ['.kinds', '.brand-page'], 'A brand’s page', 'Videos, static posts, posts, numbers and details. New project is inside Videos.')]),
  ...tabsOf(b, f, true),
];

const adminRun = (b) => [
  s('tick', `${b}/crew`, ['.world .line', '.world'], 'Your team', 'Press someone to see their work, choose which brands they can open, and set a flat rate for each task.'),
  s('clap', `${b}/crew`, T('view-logins'), 'Add people', 'Press Logins.', tap),
  s('clap', `${b}/team`, ['.page-header .btn-primary', '.page-header'], 'A login for everyone', 'Add an editor or a client here. They get their own portal, with only their own work.'),
  s('clap', `${b}/clients`, ['.page-header .btn-primary', '.page-header'], 'Client contacts', 'Everyone you work for. To add a new one, press New and choose Brand. Its page appears by itself.'),
  s('clap', `${b}/invoices`, ['.page-header .btn-primary', '.page-header'], 'Money', 'Overview says what you owe each person. Invoices, team pay and accounting are tabs here.'),
  s('clap', `${b}/earnings`, ['.page .card', '.page-header'], 'Team pay', 'What everyone earned from approved tasks, one by one.'),
  s('tick', `${b}/reports`, ['.page-header .btn-primary', '.page-header'], 'Reports', 'Write one for a client, and they see it once you publish it. What your team did each day is in the other tab.'),
  s('ping', `${b}/settings`, ['.switch-row', '.page .card'], 'Settings', 'Turn on phone notifications here, so I can reach you. Your name and password are below.'),
];

// ── Editors and the rest of the team ──
const teamAround = (b, f) => [
  s('tick', b, f ? ['.ig-post.need', '.ig-end'] : ['.needs', '.hub'], 'This is Home', 'Only what you should do now: your tasks, soonest first, and posts that are coming.'),
  s('lens', b, f ? '.stories' : '.month-box', 'Your brands', f ? 'Each circle is a brand you work on. A coloured ring means there’s something new.' : 'Each row is a brand. The numbers are how many videos are at each step.'),
  s('lens', b, T('nav-board'), 'Now go to the Board', 'These buttons take you around, from every page. Press this one.', tap),
  s('lens', `${b}/trello`, ['.kb .kl', '.kb-page'], 'Pick your work here', 'Every brand and its videos, and who has each one. Press Take it on a free video, and it’s yours.'),
  s('tick', `${b}/trello`, T('nav-tasks'), 'Now go to My tasks', 'Press it.', tap),
  s('tick', `${b}/tasks`, '.board-page', 'Only your work', 'What you took or were given. See it by brand, as a list, or by stage.'),
  s('ping', `${b}/tasks`, T('nav-posts'), 'Now go to Posts', 'Press it.', tap),
  s('ping', `${b}/posting`, T('views'), 'Coming and Posted', 'Coming is what still has to go out. Posted is what’s on Instagram already.'),
  ...others(`${b}/posting`, 'Files is where you hand in finished videos. Then Messages, My pay, Reports and Settings.'),
  s('ping', b, T('bell'), 'Notifications', 'I ring when you get new work, an answer, or changes. A red dot means it’s new.'),
  ...last(b),
];

const teamTask = (b, f) => [
  s('lens', `${b}/trello`, ['.who-chip.take', '.kb-page'], 'Take a video', 'This is practice, so nothing is saved. Press Take it. After that nobody else can have it.', { ...tap, world: { file: false } }),
  s('tick', `${b}/tasks`, ['.mine', '.board-page'], 'It’s in My tasks', 'Everything you took or were given, brand by brand.', { world: { task: 'todo' } }),
  s('tick', `${b}/tasks`, OPEN, 'Open it', 'Press the task.', { ...tap, world: { task: 'todo' } }),
  s('tick', `${b}/tasks`, '.task-rows', 'What you need to know', 'The day it’s due, which brand it’s for, and what you earn.', { task: 'p-task' }),
  s('tick', `${b}/tasks`, '.task-text', 'What to make', 'Details and links from your admin are here. Read them before you start.', { task: 'p-task' }),
  s('clap', `${b}/tasks`, '.task-next .btn-primary', 'Start working', 'Press Start, so everyone knows you’re on it.', { ...tap, task: 'p-task', world: { task: 'todo' } }),
  s('tick', `${b}/tasks`, '.stagebar', 'Now it’s Underway', 'You can also press a stage yourself, to move forward or back.', { task: 'p-task', world: { task: 'in_progress' } }),
  s('ping', `${b}/tasks`, '.task-talk .form-textarea', 'Got a question?', 'Write it here, and your admin gets a notification.', { act: 'type', value: 'Which logo should I use?', task: 'p-task' }),
  s('ping', `${b}/tasks`, '.task-talk .edit-save', 'Send it', 'Press Send.', { ...tap, task: 'p-task' }),
  s('ping', `${b}/tasks`, ['.task-said', '.task-talk'], 'It stays with the video', 'Answers show here too. Type @ and a name to call someone over.', { task: 'p-task' }),
  s('clap', `${b}/tasks`, '.task-more', 'More', 'A focus timer, its card on the board, and a way to put it back.', { task: 'p-task' }),
];

const teamHand = (b) => [
  s('lens', `${b}/tasks`, '.task-video', 'Hand in your video', 'Your finished video lives in Google Drive. Its link goes here, on the task.', { task: 'p-task', world: { task: 'in_progress', link: false, file: false } }),
  s('lens', `${b}/tasks`, '.task-video .form-input', 'Paste the Drive link', 'In Google Drive press Share, choose “Anyone with the link”, then Copy link. Paste it here.', { act: 'type', value: SAMPLE, help: 'Paste one for me', task: 'p-task' }),
  s('lens', `${b}/tasks`, ['.task-video .btn-primary', '.task-video'], 'Save it', 'Press Save.', { ...tap, task: 'p-task' }),
  s('clap', `${b}/tasks`, '.task-video', 'It plays right here', 'Your admin watches it on this card. Made a new version? Change the link here.', { task: 'p-task', world: { task: 'in_progress', link: true } }),
  s('tick', `${b}/tasks`, '.task-next .btn-primary', 'Send it for review', 'Press it, and your admin gets a notification.', { ...tap, task: 'p-task', world: { task: 'in_progress', link: true } }),
  s('tick', `${b}/tasks`, ['.task-wait', '.stagebar'], 'Now you wait', 'If something needs changing it goes back to Underway, with a comment.', { task: 'p-task', world: { task: 'review' } }),
  s('clap', `${b}/tasks`, '.stagebar', 'Approved!', 'It moves to Completed, and the video is ready to be posted.', { task: 'p-task', world: { task: 'done' } }),
  s('lens', `${b}/deliverables`, '.deliverable-card', 'It’s in Files too', 'Completed videos land in Files by themselves. Open one to read what the client says.', { world: { task: 'done', link: true, file: true } }),
  s('clap', `${b}/earnings`, ['.page .stats-grid', '.page .card'], 'And you get paid', 'Approved work lands in My pay. On time pays in full, each late day pays less.', { world: { task: 'done' } }),
];

const teamViews = (b, f) => [
  s('lens', `${b}/shoots`, ['.cal', '.shoots'], 'Shooting days', 'Every shoot is on this calendar. If you’re on one, you also get a notification.'),
  s('lens', `${b}/shoots`, '.shoot-card', 'What to film', 'Press the shoot. This one is practice.', tap),
  s('clap', `${b}/shoots`, '.tick-shot', 'Shot, then Uploaded', 'Press Shot once it’s filmed, and Uploaded once the footage is in. Then the editor can start.', tap),
  s('lens', `${b}/work`, f ? '.ig-brands a' : '.bcard-top', 'One brand', 'Press the brand to open its page. This one is practice.', { ...tap, world: { task: 'in_progress', file: true } }),
  s('lens', `${b}/brands/p-brand`, f ? '.ig-tabs.icons' : ['.kinds', '.brand-page'], 'A brand’s page', f ? 'Videos being made, and posts that are coming or already out.' : 'Press a tile to see its videos, posts and files.'),
  ...tabsOf(b, f, false),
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
  s('tick', b, T('nav-work done'), 'Now go to Work done', 'These tabs take you around, on every page. Press this one.', tap),
  s('tick', `${b}/work-done`, ['.wd-stats', '.wd-head'], 'Everything we’ve made', 'Plans, documents, videos and designs, all in one place. Tap a number to see only those.'),
  s('tick', `${b}/work-done`, ['.wd-ways', '.wd-head'], 'Three ways to look', 'A map of how it all connects, a timeline, or simply the files. Tap anything to open it right here.'),
  s('lens', `${b}/work-done`, T('nav-files'), 'Now go to Files', 'Press it.', tap),
  s('lens', `${b}/deliverables`, ['.page-header'], 'Your videos', 'Every video we make for you shows here, ready to watch.'),
  s('tick', `${b}/deliverables`, T('nav-reports'), 'Now go to Reports', 'Press it.', tap),
  s('tick', `${b}/reports`, ['.page-header'], 'How it’s going', 'Your reports, with what we did and how it performed.'),
  s('ping', `${b}/reports`, T('nav-messages'), 'Now go to Messages', 'Press it.', tap),
  s('ping', `${b}/messages`, ['.dm aside', '.dm'], 'Talk to us', 'Choose a person and write. They get a notification straight away.'),
  s('ping', `${b}/messages`, T('bell'), 'Notifications', 'I ring when a new video is ready or someone answers you. A dot means it’s new.'),
  s('clap', `${b}/messages`, T('menu'), 'Everything else', 'Projects, invoices and settings are in the menu. Press it.', tap),
  s('clap', `${b}/messages`, '.menu-places', 'Every page', 'You can change your password in Settings, and put Filmelo on your phone with Get the app.', { panel: 'menu' }),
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
    { id: 'around', title: 'Find your way around', note: 'Where everything lives', min: 2, steps: adminAround },
    { id: 'make', title: 'Make a task', note: 'Try it: name it, give it, save it', min: 2, steps: adminMake, practice: true },
    { id: 'finish', title: 'Review and finish a video', note: 'Try it: watch, approve, post', min: 2, steps: adminFinish, practice: true },
    { id: 'views', title: 'Every way to see the work', note: 'Brand, board, person, stage, week', min: 2, steps: adminViews },
    { id: 'run', title: 'Team, clients and money', note: 'People, logins, pay, invoices', min: 1, steps: adminRun },
  ],
  professional: [
    { id: 'around', title: 'Find your way around', note: 'Where everything lives', min: 2, steps: teamAround },
    { id: 'task', title: 'Do your first task', note: 'Try it: take, start, ask', min: 1, steps: teamTask, practice: true },
    { id: 'hand', title: 'Hand in a finished video', note: 'Try it: add the Drive link, send it', min: 2, steps: teamHand, practice: true },
    { id: 'views', title: 'Every way to see your work', note: 'Brand, board, stage, week, posts', min: 1, steps: teamViews, practice: true },
    { id: 'day', title: 'Your day and your pay', note: 'Reports, pay, settings', min: 1, steps: teamDay },
  ],
  client: [
    { id: 'around', title: 'Find your way around', note: 'Every tab, and what’s in it', min: 1, steps: clientAround },
    { id: 'watch', title: 'Watch a video and answer', note: 'Try it: watch, write, send', min: 1, steps: clientWatch, practice: true },
  ],
};
export const levelsFor = (user) => LEVELS[user.role] || LEVELS.professional;
export const PORTAL = { admin: 'Admin tutorial', professional: 'Editor and team tutorial', client: 'Client tutorial' };
