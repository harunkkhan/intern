DELETE FROM job_source WHERE label = 'NSF REU' AND adapter = 'scraped';--> statement-breakpoint
UPDATE job_source SET list_key = NULL WHERE list_key = 'summer-reu';