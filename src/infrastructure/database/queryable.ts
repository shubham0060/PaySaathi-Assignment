import type { QueryResult, QueryResultRow } from "pg";

export interface Queryable {
  query<TResult extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<QueryResult<TResult>>;
}