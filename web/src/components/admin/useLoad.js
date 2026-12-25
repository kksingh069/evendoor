// Loads something from the admin API. Shows the newest answer only, even if an older one arrives later.
import { useCallback, useEffect, useState } from "react";
import { send } from "@/lib/home/remote";

export const admin = (method, path, body) => send(method, `/v1/admin${path}`, body);

export function useLoad(path) {
  const [state, setState] = useState({ path: null, data: null, error: null });
  const [again, setAgain] = useState(0);
  useEffect(() => {
    let old = false;
    admin("GET", path).then(
      (data) => !old && setState({ path, data, error: null }),
      (err) => !old && setState({ path, data: null, error: err.message }),
    );
    return () => { old = true; };
  }, [path, again]);
  const reload = useCallback(() => setAgain((n) => n + 1), []);
  return { data: state.data, error: state.error, loading: state.path !== path, reload };
}
