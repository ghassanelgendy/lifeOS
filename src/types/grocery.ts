export type GroceryPeriod = 'weekly' | 'biweekly' | 'monthly';

export interface GroceryItem {
  id: string;
  name: string;
  /** For one week */
  quantity: number;
  unit: string;
  /** Price of one week's quantity */
  price_egp: number | null;
}

export type GroceryItemInput = Omit<GroceryItem, 'id'> & { id?: string };

export interface GroceryRun {
  id: string;
  task_id: string;
  period: GroceryPeriod;
  /** yyyy-MM-dd */
  period_start: string;
  /** yyyy-MM-dd, first day not covered */
  period_end: string;
  repeat: boolean;
}
