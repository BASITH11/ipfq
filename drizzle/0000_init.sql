CREATE TABLE `admin_users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`username` varchar(64) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`last_login_at` datetime,
	`password_changed_at` datetime,
	CONSTRAINT `admin_users_id` PRIMARY KEY(`id`),
	CONSTRAINT `admin_users_username` UNIQUE(`username`)
);
--> statement-breakpoint
CREATE TABLE `articles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(191) NOT NULL,
	`title` varchar(255) NOT NULL,
	`category` varchar(100) NOT NULL DEFAULT '',
	`excerpt` text NOT NULL,
	`body` longtext NOT NULL,
	`cover_media_id` int,
	`status` varchar(16) NOT NULL DEFAULT 'draft',
	`published_at` datetime,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `articles_id` PRIMARY KEY(`id`),
	CONSTRAINT `articles_slug` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `config` (
	`key` varchar(64) NOT NULL,
	`value` text NOT NULL,
	CONSTRAINT `config_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `contact_messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(200) NOT NULL,
	`email` varchar(254) NOT NULL,
	`phone` varchar(50) NOT NULL DEFAULT '',
	`company` varchar(200) NOT NULL DEFAULT '',
	`message` text NOT NULL,
	`ip` varchar(64),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`read_at` datetime,
	`email_status` varchar(20) NOT NULL DEFAULT 'pending',
	`email_error` varchar(500),
	CONSTRAINT `contact_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `login_attempts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ip` varchar(64) NOT NULL,
	`username` varchar(64) NOT NULL,
	`success` boolean NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `login_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `media` (
	`id` int AUTO_INCREMENT NOT NULL,
	`key` varchar(32) NOT NULL,
	`original_name` varchar(255) NOT NULL,
	`original_file` varchar(64) NOT NULL,
	`mime` varchar(64) NOT NULL,
	`width` int NOT NULL,
	`height` int NOT NULL,
	`bytes` int NOT NULL,
	`alt` varchar(500) NOT NULL DEFAULT '',
	`variants` text NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `media_id` PRIMARY KEY(`id`),
	CONSTRAINT `media_key` UNIQUE(`key`)
);
--> statement-breakpoint
CREATE TABLE `pages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(191) NOT NULL,
	`title` varchar(255) NOT NULL,
	`template` varchar(32) NOT NULL DEFAULT 'standard',
	`sort_order` int NOT NULL DEFAULT 0,
	`meta_description` text,
	CONSTRAINT `pages_id` PRIMARY KEY(`id`),
	CONSTRAINT `pages_slug` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `sections` (
	`id` int AUTO_INCREMENT NOT NULL,
	`page_id` int NOT NULL,
	`type` varchar(64) NOT NULL,
	`label` varchar(255) NOT NULL,
	`data_draft` longtext NOT NULL,
	`data_published` longtext,
	`visible_draft` boolean NOT NULL DEFAULT true,
	`visible_published` boolean NOT NULL DEFAULT true,
	`sort_draft` int NOT NULL DEFAULT 0,
	`sort_published` int NOT NULL DEFAULT 0,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`published_at` datetime,
	CONSTRAINT `sections_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(64) NOT NULL,
	`user_id` int NOT NULL,
	`csrf_token` varchar(64) NOT NULL,
	`expires_at` datetime NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`ip` varchar(64),
	`user_agent` varchar(255),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` varchar(64) NOT NULL,
	`draft` longtext NOT NULL,
	`published` longtext,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`published_at` datetime,
	CONSTRAINT `settings_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE INDEX `contact_messages_created` ON `contact_messages` (`created_at`);--> statement-breakpoint
CREATE INDEX `login_attempts_ip` ON `login_attempts` (`ip`,`created_at`);--> statement-breakpoint
CREATE INDEX `login_attempts_user` ON `login_attempts` (`username`,`created_at`);--> statement-breakpoint
CREATE INDEX `sections_page` ON `sections` (`page_id`);--> statement-breakpoint
CREATE INDEX `sessions_user` ON `sessions` (`user_id`);