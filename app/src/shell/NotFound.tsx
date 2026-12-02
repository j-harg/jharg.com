import {Link} from "react-router";
import {EmptyState} from "../gridline";
import {useTitle} from "./useTitle";

export function NotFound() {
  useTitle("Not found");
  return <EmptyState title="Page not found">
    <p>There's nothing at this address. Try the <Link to="/">home page</Link>.</p>
  </EmptyState>;
}
