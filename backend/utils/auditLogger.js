const AuditLog = require('../models/AuditLog');

/**
 * Record an administrative or operational event in AuditLog.
 */
async function logAudit({
  user,
  action,
  entityType,
  entityId = '',
  description,
  metadata = {},
}) {
  try {
    await AuditLog.create({
      user: user ? user._id : null,
      userName: user ? user.name : 'System',
      role: user ? user.role : 'system',
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      description,
      metadata,
    });
  } catch (error) {
    console.error('Audit log error:', error.message);
  }
}

module.exports = { logAudit };
