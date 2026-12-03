export const chatChannels = Object.freeze({
  FRONT_DESK: 'frontdesk',
  RIDER: 'rider',
  ADMIN_FRONT_DESK: 'admin_frontdesk',
  ADMIN_RIDER: 'admin_rider',
  STAFF_DIRECT: 'staff_direct',
});

export const canAccessChatChannel = ({ role, uid, riderId }, order, channel) => {
  if (!order) return false;

  if (role === 'user') {
    if (String(order.userId) !== String(uid)) return false;
    return channel === chatChannels.FRONT_DESK
      || (channel === chatChannels.RIDER && Boolean(order.riderId));
  }

  if (role === 'employee') {
    return channel === chatChannels.FRONT_DESK
      || channel === chatChannels.ADMIN_FRONT_DESK;
  }

  if (role === 'rider') {
    return [chatChannels.RIDER, chatChannels.ADMIN_RIDER].includes(channel)
      && Boolean(riderId)
      && String(order.riderId) === String(riderId);
  }

  if (role === 'admin') {
    return channel === chatChannels.ADMIN_FRONT_DESK
      || (channel === chatChannels.ADMIN_RIDER && Boolean(order.riderId));
  }

  return false;
};

export const canAccessStaffDirectChat = ({ role, staffId }, staffProfile) => {
  if (!staffProfile || !['employee', 'rider'].includes(staffProfile.staffType)) return false;
  if (role === 'admin') return true;
  return role === staffProfile.staffType && String(staffId) === String(staffProfile.id);
};
