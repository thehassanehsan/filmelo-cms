import { Buddy } from './Buddy';

// Stands in for a Google Drive video during the tutorial
export const isPractice = (link) => /filmelo-practice/.test(link || '');
export const PracticeVideo = () => <span className="practice-video" role="img" aria-label="A practice video playing"><Buddy mood="cheer" size={86}/><b>Your video plays here</b><i/></span>;
