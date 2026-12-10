import { useEffect, useState } from "react";
import { passkeyService } from "../../services/passkey.service";
export function usePasskeyVisibility(
  identifier: string,
  passwordStep: boolean,
) {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let active = true;
    setAvailable(false);
    if (passwordStep)
      void passkeyService
        .visibleFor(identifier)
        .then((result) => {
          if (active) setAvailable(result);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [identifier, passwordStep]);
  return available;
}
