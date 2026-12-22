-- Geen cascade bij verwijdering van het oorspronkelijke object of de beheerder.
CREATE TABLE IF NOT EXISTS studymemora.admin_audit (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    admin_id INT NOT NULL,
    action VARCHAR(32) NOT NULL,
    resource_type VARCHAR(16) NOT NULL,
    resource_id INT NOT NULL,
    related_id INT NULL,
    occurred_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    outcome ENUM('success') NOT NULL,
    INDEX idx_admin_time (admin_id, occurred_at)
) ENGINE=InnoDB;
