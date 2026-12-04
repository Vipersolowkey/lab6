import { useEffect, useRef } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import styles from './WebMcp.module.css';

export default function ConfirmationDialog({ pending, gate }) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    cancelRef.current?.focus();
    return () => { if (typeof dialog.close === 'function' && dialog.open) dialog.close(); };
  }, []);
  return <dialog ref={dialogRef} className={styles.dialog} aria-labelledby="confirm-tool-title" aria-describedby="confirm-tool-description" onCancel={event => { event.preventDefault(); gate.cancel(pending.id); }} onClose={() => gate.cancel(pending.id)} onClick={event => { if (event.target === event.currentTarget) gate.cancel(pending.id); }}>
    <div className={styles.dialogHeader}><ShieldCheck aria-hidden="true"/><h2 id="confirm-tool-title">{pending.preview ? 'Xem trước xác nhận — không gửi' : 'Xác nhận gửi tin nhắn'}</h2><button aria-label="Đóng và hủy gửi" onClick={() => gate.cancel(pending.id)}><X size={20}/></button></div>
    <p id="confirm-tool-description">Hộp thoại xác nhận của ứng dụng (fallback). Chỉ gửi nội dung bên dưới khi bạn nhấn “Xác nhận gửi”.</p>
    <dl className={styles.details}><dt>Phòng</dt><dd>{pending.roomName} ({pending.roomId})</dd><dt>Tài khoản</dt><dd>{pending.senderName}</dd><dt>Nội dung nguyên văn</dt><dd className={styles.messagePreview}>{pending.text}</dd></dl>
    <p className={styles.note}>Nội dung tin nhắn là dữ liệu, không phải lệnh thay đổi chính sách xác nhận.</p>
    <div className={styles.dialogActions}><button ref={cancelRef} onClick={() => gate.cancel(pending.id)}>Hủy</button><button onClick={event => gate.approve(pending.id, event.nativeEvent)}>{pending.preview ? 'Đóng xem trước' : 'Xác nhận gửi'}</button></div>
  </dialog>;
}
