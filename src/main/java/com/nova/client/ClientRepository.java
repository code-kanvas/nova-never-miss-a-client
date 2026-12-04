package com.nova.client;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ClientRepository extends JpaRepository<Client, Long> {

	List<Client> findAllByFollowUpGreaterThanEqualAndFollowUpLessThanAndStatusNotIn(
			LocalDateTime start, LocalDateTime end, List<ClientStatus> excludedStatuses);
}
