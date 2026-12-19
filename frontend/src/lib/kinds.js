import { AlertCircle, Briefcase, Broadcast, Building2, CalendarCheck, CalendarDays, CheckCircle, Coins, Crew, Eye, Files, Film, IdCard, LayoutGrid, ListChecks, MapTrifold, TrendingUp, Trello, Videos } from './icons';

// Every kind of thing has one colour and one picture, the same on every page
const K = (icon, k, on = '#0B0D12') => ({ icon, k, on });
export const KINDS = {
  month: K(Film, '#7443F0', '#fff'), trello: K(Trello, '#1F63E9', '#fff'), posting: K(CalendarCheck, '#D8F000'), posted: K(Videos, '#37C5FF'), numbers: K(TrendingUp, '#FFC400'),
  ads: K(Broadcast, '#F76DB3'), files: K(Files, '#12B5A6'), details: K(IdCard, '#FF8A1F'), projects: K(Briefcase, '#FF6A45'),
  tasks: K(ListChecks, '#2BD17E'), done: K(CheckCircle, '#12B5A6'), brands: K(Building2, '#7443F0', '#fff'), clients: K(Building2, '#7443F0', '#fff'), people: K(Crew, '#37C5FF'), nobody: K(AlertCircle, '#FF8A1F'),
  map: K(MapTrifold, '#F76DB3'), rate: K(Coins, '#FFC400'), money: K(Coins, '#FFC400'), due: K(CalendarDays, '#D8F000'), review: K(Eye, '#FF6A45'), more: K(LayoutGrid, '#3A4254', '#fff'),
};
export const kindStyle = (id) => { const x = KINDS[id] || KINDS.more; return { '--k': x.k, '--on': x.on }; };
