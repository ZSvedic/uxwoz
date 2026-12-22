// The privacy page's only script (GET /privacy.js, built by admin.ts): it counts the visit.
import { askRole, viewed } from './analytics.ts'

viewed()
askRole()
