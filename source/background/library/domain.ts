import type { UsedCredentials } from "../types.js";
import { disabledDomainForLoginURL } from "../../shared/library/domain.js";

// What "Disable" on the save dialog stores: the capture page's host without its port, the
// same string the dialog shows and the prompt check compares (B-781)
export function extractDomainFromCredentials(credentials: UsedCredentials): string | null {
    return disabledDomainForLoginURL(credentials.url);
}
