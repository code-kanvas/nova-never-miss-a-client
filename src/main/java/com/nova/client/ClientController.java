package com.nova.client;

import java.time.LocalDate;
import java.util.List;

import jakarta.validation.Valid;

import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/clients")
public class ClientController {

	private final ClientRepository clients;
	private final InvoiceRepository invoices;

	public ClientController(ClientRepository clients, InvoiceRepository invoices) {
		this.clients = clients;
		this.invoices = invoices;
	}

	@GetMapping
	public List<Client> getClients() {
		return clients.findAll(Sort.by(Sort.Direction.ASC, "followUp"));
	}

	@GetMapping("/today")
	public List<Client> getTodaysFollowUps() {
		LocalDate today = LocalDate.now();
		return clients.findAllByFollowUpGreaterThanEqualAndFollowUpLessThanAndStatusNotIn(
				today.atStartOfDay(), today.plusDays(1).atStartOfDay(),
				List.of(ClientStatus.DEAL_DONE, ClientStatus.LOST));
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public Client createClient(@Valid @RequestBody ClientRequest request) {
		return clients.save(toClient(new Client(), request));
	}

	@PutMapping("/{id}")
	public Client updateClient(@PathVariable Long id, @Valid @RequestBody ClientRequest request) {
		Client client = clients.findById(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Client not found"));
		return clients.save(toClient(client, request));
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@Transactional
	public void deleteClient(@PathVariable Long id) {
		if (!clients.existsById(id)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Client not found");
		}
		invoices.deleteAllByClientId(id);
		clients.deleteById(id);
	}

	@DeleteMapping
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@Transactional
	public void deleteAllClients() {
		invoices.deleteAllInBatch();
		clients.deleteAllInBatch();
	}

	private Client toClient(Client client, ClientRequest request) {
		client.setName(request.name().trim());
		client.setPhone(request.phone().trim());
		client.setCompany(request.company());
		client.setRequirement(request.requirement());
		client.setBudget(request.budget());
		client.setTotalAmount(request.totalAmount());
		client.setPaidAmount(request.paidAmount());
		client.setSource(request.source());
		client.setStatus(request.status());
		client.setFollowUp(request.followUp());
		client.setNotes(request.notes());
		return client;
	}
}
