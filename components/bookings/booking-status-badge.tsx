import styles from './booking-status-badge.module.css';
import {bookingStatusLabel} from '../../lib/booking-display';
const tones:Record<string,string>={pending:styles.pending,confirmed:styles.confirmed,upcoming:styles.confirmed,in_progress:styles.progress,completed:styles.completed,cancelled:styles.cancelled,rejected:styles.rejected};
export function BookingStatusBadge({status,label}:{status:string;label?:string}){return <span className={`${styles.badge} ${tones[status]??styles.neutral}`}>{label??bookingStatusLabel[status]??status.replace(/_/g,' ')}</span>;}
