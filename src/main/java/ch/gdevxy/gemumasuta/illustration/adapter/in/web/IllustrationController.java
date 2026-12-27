package ch.gdevxy.gemumasuta.illustration.adapter.in.web;

import ch.gdevxy.gemumasuta.illustration.application.Gallery;
import ch.gdevxy.gemumasuta.illustration.application.PlacePictures;
import ch.gdevxy.gemumasuta.illustration.application.Portraits;
import ch.gdevxy.gemumasuta.illustration.application.UploadedPictures;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingFailedException;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingLimitReachedException;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import java.io.IOException;
import java.io.InputStream;
import java.time.Duration;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
class IllustrationController {

	private static final CacheControl FOR_EVER = CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable();

	private final Gallery gallery;
	private final Portraits portraits;
	private final PlacePictures places;

	@GetMapping("/pictures/{id}")
	ResponseEntity<byte[]> picture(@PathVariable UUID id) {
		var exhibit = gallery.show(id);
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType(exhibit.mediaType()))
				.cacheControl(FOR_EVER)
				.header("X-Content-Type-Options", "nosniff")
				.body(exhibit.content());
	}

	@PostMapping("/campaigns/{campaign}/people/{person}/portrait")
	PersonView paint(GmId gm, @PathVariable UUID campaign, @PathVariable UUID person, @RequestParam(name = "with", required = false) AiProvider wanted) {
		return portraits.paint(gm, new CampaignId(campaign), person, wanted);
	}

	@PutMapping(path = "/campaigns/{campaign}/people/{person}/portrait", consumes = {MediaType.IMAGE_JPEG_VALUE, MediaType.IMAGE_PNG_VALUE})
	PersonView upload(GmId gm, @PathVariable UUID campaign, @PathVariable UUID person, InputStream content) throws IOException {
		return portraits.upload(gm, new CampaignId(campaign), person, content.readNBytes(UploadedPictures.LARGEST + 1));
	}

	@GetMapping("/campaigns/{campaign}/people/{person}/portrait/description")
	Description description(GmId gm, @PathVariable UUID campaign, @PathVariable UUID person) {
		return new Description(portraits.describe(gm, new CampaignId(campaign), person));
	}

	@DeleteMapping("/campaigns/{campaign}/people/{person}/portrait")
	PersonView remove(GmId gm, @PathVariable UUID campaign, @PathVariable UUID person) {
		return portraits.remove(gm, new CampaignId(campaign), person);
	}

	@PostMapping(path = "/campaigns/{campaign}/pictures", consumes = {MediaType.IMAGE_JPEG_VALUE, MediaType.IMAGE_PNG_VALUE})
	UploadedPicture upload(GmId gm, @PathVariable UUID campaign, InputStream content) throws IOException {
		return new UploadedPicture(places.keep(gm, new CampaignId(campaign), content.readNBytes(UploadedPictures.LARGEST + 1)));
	}

	record Description(String text) {
	}

	record UploadedPicture(UUID id) {
	}

	@ExceptionHandler
	ProblemDetail handle(PaintingFailedException e) {
		return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, e.getMessage());
	}

	@ExceptionHandler
	ProblemDetail handle(PaintingLimitReachedException e) {
		return ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, e.getMessage());
	}
}
