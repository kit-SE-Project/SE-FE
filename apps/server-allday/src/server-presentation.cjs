function reservationState(server = {}) {
  if (server.status === 'MAINTENANCE') return { allowed: false, badgeStatus: 'MAINTENANCE', reason: '점검 중에는 신규 예약을 받지 않습니다.' };
  if (server.status === 'QUARANTINED') return { allowed: false, badgeStatus: 'CHECK_REQUIRED', reason: '관리자의 장비 확인이 필요해 신규 예약을 중지했습니다.' };
  if (server.status !== 'AVAILABLE') return { allowed: false, badgeStatus: 'CHECK_REQUIRED', reason: '장비 상태를 확인하지 못해 신규 예약을 받지 않습니다.' };
  if (server.reservationAllowed === true) return { allowed: true, badgeStatus: 'RESERVABLE', reason: '' };
  if (server.observedStatus === 'UNKNOWN' || server.observedStatus === 'QUARANTINED') {
    return { allowed: false, badgeStatus: 'RESERVATION_PAUSED', reason: '장비의 정상 상태를 확인하지 못해 신규 예약이 일시 중지되었습니다.' };
  }
  return { allowed: false, badgeStatus: 'RESERVATION_PAUSED', reason: '현재 신규 예약을 받지 않습니다. 관리자에게 장비 상태를 확인해 주세요.' };
}

function serverUsageState(server, rentals) {
  const booking = reservationState(server);
  if (['MAINTENANCE', 'QUARANTINED', 'UNKNOWN'].includes(server.status)) return booking.badgeStatus;
  const open = rentals.filter(rental => rental.serverId === server.id);
  if (open.some(rental => rental.status === 'RETURNING')) return 'RETURNING';
  if (open.some(rental => rental.status === 'ACTIVE')) return 'ACTIVE';
  if (open.some(rental => rental.status === 'PROVISIONING')) return 'PROVISIONING';
  if (open.some(rental => ['RESERVED', 'READY', 'RETAINED'].includes(rental.status))) return 'BOOKED';
  return booking.badgeStatus;
}

module.exports = { reservationState, serverUsageState };
