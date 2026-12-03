export const canProvisionStaffAccount = ({
  emailVerified,
  createdDuringInvitation,
  alreadyProvisionedStaff = false
}) => Boolean(emailVerified || createdDuringInvitation || alreadyProvisionedStaff);
