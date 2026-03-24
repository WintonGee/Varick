PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_accrual_records` (
	`accrual_id` text PRIMARY KEY NOT NULL,
	`line_item_id` text NOT NULL,
	`gl_account` text NOT NULL,
	`amount` real NOT NULL,
	`service_period_end` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`accrual_journal_entry_id` text,
	`reversal_journal_entry_id` text,
	FOREIGN KEY (`line_item_id`) REFERENCES `invoice_line_items`(`line_item_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`gl_account`) REFERENCES `gl_accounts`(`gl_code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`accrual_journal_entry_id`) REFERENCES `journal_entries`(`journal_entry_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reversal_journal_entry_id`) REFERENCES `journal_entries`(`journal_entry_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_accrual_records`("accrual_id", "line_item_id", "gl_account", "amount", "service_period_end", "status", "accrual_journal_entry_id", "reversal_journal_entry_id") SELECT "accrual_id", "line_item_id", "gl_account", "amount", "service_period_end", "status", "accrual_journal_entry_id", "reversal_journal_entry_id" FROM `accrual_records`;--> statement-breakpoint
DROP TABLE `accrual_records`;--> statement-breakpoint
ALTER TABLE `__new_accrual_records` RENAME TO `accrual_records`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_amortization_schedules` (
	`schedule_id` text PRIMARY KEY NOT NULL,
	`line_item_id` text NOT NULL,
	`prepaid_gl_account` text NOT NULL,
	`expense_gl_account` text NOT NULL,
	`total_amount` real NOT NULL,
	`monthly_amount` real NOT NULL,
	`num_months` integer NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	FOREIGN KEY (`line_item_id`) REFERENCES `invoice_line_items`(`line_item_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`prepaid_gl_account`) REFERENCES `gl_accounts`(`gl_code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`expense_gl_account`) REFERENCES `gl_accounts`(`gl_code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_amortization_schedules`("schedule_id", "line_item_id", "prepaid_gl_account", "expense_gl_account", "total_amount", "monthly_amount", "num_months", "start_date", "end_date") SELECT "schedule_id", "line_item_id", "prepaid_gl_account", "expense_gl_account", "total_amount", "monthly_amount", "num_months", "start_date", "end_date" FROM `amortization_schedules`;--> statement-breakpoint
DROP TABLE `amortization_schedules`;--> statement-breakpoint
ALTER TABLE `__new_amortization_schedules` RENAME TO `amortization_schedules`;