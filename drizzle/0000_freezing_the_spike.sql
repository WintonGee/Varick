CREATE TABLE `accrual_records` (
	`accrual_id` text PRIMARY KEY NOT NULL,
	`line_item_id` text NOT NULL,
	`gl_account` text NOT NULL,
	`amount` real NOT NULL,
	`service_period_end` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`accrual_journal_entry_id` text,
	`reversal_journal_entry_id` text,
	FOREIGN KEY (`line_item_id`) REFERENCES `invoice_line_items`(`line_item_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`accrual_journal_entry_id`) REFERENCES `journal_entries`(`journal_entry_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reversal_journal_entry_id`) REFERENCES `journal_entries`(`journal_entry_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `amortization_entries` (
	`entry_id` text PRIMARY KEY NOT NULL,
	`schedule_id` text NOT NULL,
	`period_month` text NOT NULL,
	`amount` real NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`journal_entry_id` text,
	FOREIGN KEY (`schedule_id`) REFERENCES `amortization_schedules`(`schedule_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`journal_entry_id`) REFERENCES `journal_entries`(`journal_entry_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `amortization_schedules` (
	`schedule_id` text PRIMARY KEY NOT NULL,
	`line_item_id` text NOT NULL,
	`prepaid_gl_account` text NOT NULL,
	`expense_gl_account` text NOT NULL,
	`total_amount` real NOT NULL,
	`monthly_amount` real NOT NULL,
	`num_months` integer NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	FOREIGN KEY (`line_item_id`) REFERENCES `invoice_line_items`(`line_item_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `approval_records` (
	`approval_id` text PRIMARY KEY NOT NULL,
	`invoice_id` text NOT NULL,
	`required_approver` text NOT NULL,
	`override_reason` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`decided_at` text,
	`notes` text,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`invoice_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `corrections` (
	`correction_id` text PRIMARY KEY NOT NULL,
	`line_item_id` text NOT NULL,
	`original_gl` text NOT NULL,
	`corrected_gl` text NOT NULL,
	`original_treatment` text,
	`corrected_treatment` text,
	`error_pattern` text,
	`notes` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`line_item_id`) REFERENCES `invoice_line_items`(`line_item_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `eval_results` (
	`eval_id` text PRIMARY KEY NOT NULL,
	`run_id` text NOT NULL,
	`invoice_id` text NOT NULL,
	`line_item_id` text,
	`check_type` text NOT NULL,
	`expected_value` text NOT NULL,
	`actual_value` text NOT NULL,
	`is_correct` integer NOT NULL,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`invoice_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`line_item_id`) REFERENCES `invoice_line_items`(`line_item_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `flags` (
	`flag_id` text PRIMARY KEY NOT NULL,
	`invoice_id` text NOT NULL,
	`line_item_id` text,
	`reason` text NOT NULL,
	`details` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`invoice_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`line_item_id`) REFERENCES `invoice_line_items`(`line_item_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `gl_accounts` (
	`gl_code` text PRIMARY KEY NOT NULL,
	`account_name` text NOT NULL,
	`category` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `invoice_line_items` (
	`line_item_id` text PRIMARY KEY NOT NULL,
	`invoice_id` text NOT NULL,
	`description` text NOT NULL,
	`amount` real NOT NULL,
	`unit_cost` real,
	`quantity` integer,
	`service_period_start` text,
	`service_period_end` text,
	`gl_account` text,
	`treatment` text,
	`classification_status` text DEFAULT 'pending' NOT NULL,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`invoice_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`gl_account`) REFERENCES `gl_accounts`(`gl_code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `invoices` (
	`invoice_id` text PRIMARY KEY NOT NULL,
	`vendor_id` text NOT NULL,
	`po_number` text,
	`invoice_date` text NOT NULL,
	`department` text NOT NULL,
	`total_amount` real NOT NULL,
	`service_period_start` text,
	`service_period_end` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`mode` text DEFAULT 'live' NOT NULL,
	FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`vendor_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`po_number`) REFERENCES `purchase_orders`(`po_number`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `journal_entries` (
	`journal_entry_id` text PRIMARY KEY NOT NULL,
	`invoice_id` text NOT NULL,
	`entry_type` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`total_amount` real NOT NULL,
	`posted_at` text,
	`reversed_by` text,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`invoice_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `journal_entry_lines` (
	`line_id` text PRIMARY KEY NOT NULL,
	`journal_entry_id` text NOT NULL,
	`gl_account` text NOT NULL,
	`debit` real DEFAULT 0 NOT NULL,
	`credit` real DEFAULT 0 NOT NULL,
	`description` text NOT NULL,
	`line_item_id` text,
	FOREIGN KEY (`journal_entry_id`) REFERENCES `journal_entries`(`journal_entry_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`gl_account`) REFERENCES `gl_accounts`(`gl_code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`line_item_id`) REFERENCES `invoice_line_items`(`line_item_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `purchase_orders` (
	`po_number` text PRIMARY KEY NOT NULL,
	`vendor_id` text NOT NULL,
	`department` text NOT NULL,
	`approved_amount` real NOT NULL,
	`date` text NOT NULL,
	FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`vendor_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `shadow_proposals` (
	`proposal_id` text PRIMARY KEY NOT NULL,
	`invoice_id` text NOT NULL,
	`line_item_id` text NOT NULL,
	`proposed_gl` text NOT NULL,
	`proposed_treatment` text NOT NULL,
	`proposed_approval_route` text NOT NULL,
	`proposed_journal_entries` text NOT NULL,
	`review_status` text DEFAULT 'pending' NOT NULL,
	`reviewer_notes` text,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`invoice_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`line_item_id`) REFERENCES `invoice_line_items`(`line_item_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `vendors` (
	`vendor_id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL
);
