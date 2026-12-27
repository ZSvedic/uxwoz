// The only script of the privacy page and of /about (GET /privacy.js, built by admin.ts): it counts the visit.
import { askRole, viewed } from './analytics.ts'

viewed()
askRole()
