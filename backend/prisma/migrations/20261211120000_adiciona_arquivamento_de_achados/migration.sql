-- AlterTable
ALTER TABLE `Finding` ADD COLUMN `archiveReason` VARCHAR(1000) NULL,
    ADD COLUMN `archivedAt` DATETIME(3) NULL,
    ADD COLUMN `archivedById` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `StatusHistory` ADD COLUMN `action` ENUM('STATUS_CHANGE', 'ARCHIVED', 'RESTORED') NOT NULL DEFAULT 'STATUS_CHANGE';

-- CreateIndex
CREATE INDEX `Finding_projectId_archivedAt_idx` ON `Finding`(`projectId`, `archivedAt`);

-- AddForeignKey
ALTER TABLE `Finding` ADD CONSTRAINT `Finding_archivedById_fkey` FOREIGN KEY (`archivedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

