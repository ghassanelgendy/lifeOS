/** Something the plan habits depend on changed. Kept apart so plan hooks need not load the sync. */
export const PLAN_CHANGED = 'lifeos:planChanged';

export const announcePlanChanged = () => void window.dispatchEvent(new Event(PLAN_CHANGED));
