declare module 'sql.js' {
  export type SqlValue = number | string | Uint8Array | null;
  export interface Statement {
    bind(params?: SqlValue[]): boolean;
    step(): boolean;
    getAsObject(): Record<string, unknown>;
    free(): boolean;
  }
  export class Database {
    constructor(data?: ArrayLike<number> | Buffer | null);
    run(sql: string): Database;
    prepare(sql: string): Statement;
    export(): Uint8Array;
  }
  export default function initSqlJs(): Promise<{ Database: typeof Database }>;
}
